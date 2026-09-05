# ReachInbox

<p align="center">
  <strong>A production-minded email scheduling workspace</strong><br />
  Compose once, schedule with confidence, and observe every delivery.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/frontend-React%2018%20%2B%20Vite-61dafb?style=flat-square" alt="React and Vite" />
  <img src="https://img.shields.io/badge/backend-Express%20%2B%20TypeScript-3178c6?style=flat-square" alt="Express and TypeScript" />
  <img src="https://img.shields.io/badge/queue-BullMQ%20%2B%20Redis-dc382d?style=flat-square" alt="BullMQ and Redis" />
  <img src="https://img.shields.io/badge/email-Ethereal%20SMTP-6f42c1?style=flat-square" alt="Ethereal SMTP" />
</p>

ReachInbox is a mini production-style email scheduling platform. Authenticated users can
compose messages, import recipient lists, configure delivery timing and hourly limits, and
track scheduled or sent email jobs from a focused dashboard.

> **Local development note:** PostgreSQL is hosted on Neon, Redis uses an Upstash TCP
> connection, and Elasticsearch runs locally through Docker Compose.

---

## Contents

- [What is included](#what-is-included)
- [Architecture at a glance](#architecture-at-a-glance)
- [Prerequisites](#prerequisites)
- [Configuration](#configuration)
- [Run the backend](#run-the-backend)
- [Run the frontend](#run-the-frontend)
- [Set up Ethereal Email](#set-up-ethereal-email)
- [How scheduling works](#how-scheduling-works)
- [Persistence, rate limiting, and concurrency](#persistence-rate-limiting-and-concurrency)
- [Feature map](#feature-map)
- [Useful commands](#useful-commands)
- [Troubleshooting](#troubleshooting)

## What is included

| Area | Stack |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, React Hook Form |
| Backend | Node.js 20+, Express, TypeScript, Prisma |
| Persistence | Neon PostgreSQL |
| Queueing | BullMQ 5 backed by Upstash Redis |
| Email delivery | Nodemailer with Ethereal SMTP |
| Search | Elasticsearch 8 |
| Integrations | Google OAuth, Slack OAuth and notifications |
| Operations | Bull Board, Pino logging, Docker Compose |

## Architecture at a glance

```text
┌──────────────────────┐
│ React / Vite client  │
│ Login · Compose · UI  │
└──────────┬───────────┘
           │ HTTP + cookie auth
           ▼
┌──────────────────────────────────────────────┐
│ Express API                                  │
│ validation · auth · scheduling · search      │
└───────┬───────────────┬───────────────┬──────┘
        │               │               │
        ▼               ▼               ▼
  PostgreSQL        BullMQ / Redis   Elasticsearch
  source of truth   delayed jobs     filtered search
                        │
                        ▼
                 BullMQ worker
                 ├─ delay reservation
                 ├─ hourly quota
                 ├─ Ethereal SMTP
                 ├─ status persistence
                 └─ Slack notification
```

The server starts Express, connects to its dependencies, performs one startup reconciliation,
and starts an embedded BullMQ worker. A second worker can be started for multi-worker testing.

## Prerequisites

- Node.js 20 LTS or newer and npm 10+
- Docker Desktop running
- Neon PostgreSQL database
- Upstash Redis **TCP** URL (`redis://` or `rediss://`, not the REST URL)
- Google OAuth credentials
- Optional Slack OAuth credentials
- Ethereal Email test account

## Configuration

From the repository root:

```powershell
Copy-Item .env.example .env
Copy-Item .env.example server\.env
Copy-Item client\.env.example client\.env
```

Fill the empty values in both `.env` and `server\.env`. Keep them aligned because Prisma CLI
reads `server/.env`.

### Required values

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL pooled connection string; include `?sslmode=require` |
| `REDIS_URL` | Upstash TCP connection string; do not use the HTTPS REST URL |
| `SESSION_SECRET` | Long random value used for sessions and token encryption |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth application credentials |
| `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` | Slack OAuth application credentials |
| `ETHEREAL_SMTP_USER` / `ETHEREAL_SMTP_PASSWORD` | Ethereal test mailbox credentials |

The default local values include:

```dotenv
PORT=5000
FRONTEND_URL=http://localhost:5173
ELASTICSEARCH_URL=http://localhost:9200
ELASTICSEARCH_INDEX=emails
WORKER_CONCURRENCY=5
DEFAULT_EMAIL_DELAY_SECONDS=2
DEFAULT_MAX_EMAILS_PER_HOUR=200
BULL_BOARD_USERNAME=admin
BULL_BOARD_PASSWORD=admin123
```

The client uses `client/.env`:

```dotenv
VITE_BACKEND_URL=http://localhost:5000
```

## Run the backend

### 1. Install dependencies

```powershell
npm run install-all
```

### 2. Start local Elasticsearch

Only Elasticsearch runs in Docker; Neon provides PostgreSQL and Upstash provides Redis.

```powershell
npm run docker:up
docker compose ps
```

Verify Elasticsearch:

```powershell
curl http://localhost:9200/_cluster/health
```

### 3. Prepare Prisma

```powershell
npm run prisma:generate
npm run prisma:migrate
```

Optional development seed:

```powershell
npm run prisma:seed
```

### 4. Start the API and embedded worker

```powershell
npm run dev:server
```

The backend is available at `http://localhost:5000`. It includes:

- Express API
- Embedded BullMQ worker
- Health endpoint: `http://localhost:5000/api/health`
- Bull Board: `http://localhost:5000/admin/queues`

For multi-worker testing, open another terminal and run:

```powershell
npm run dev:worker
```

## Run the frontend

In another terminal:

```powershell
npm run dev:client
```

Open [http://localhost:5173](http://localhost:5173).

The frontend provides Google login, the scheduled/sent dashboard, search, compose, recipient
list upload, scheduling controls, email details, and delivery previews.

## Set up Ethereal Email

Ethereal is a safe test SMTP provider. It captures messages in a preview inbox instead of
delivering them to real recipients.

### Option A: use the project helper

```powershell
npm --prefix server run ethereal:create
```

Copy the printed values into both `.env` and `server/.env`:

```dotenv
ETHEREAL_SMTP_USER=your-user@ethereal.email
ETHEREAL_SMTP_PASSWORD=your-password
```

### Option B: create an account manually

1. Open [ethereal.email/create](https://ethereal.email/create).
2. Create a test account.
3. Copy its username and password into the environment files.
4. Restart the backend.
5. View messages at [ethereal.email/messages](https://ethereal.email/messages).

The SMTP host and port are fixed by the server (`smtp.ethereal.email:587`). Each successful
email stores an Ethereal `previewUrl`, which is available from the email detail screen.

## How scheduling works

When the compose form is submitted:

1. `POST /api/emails/schedule` validates the sender, start time, delay, hourly limit, and
   recipient list with Zod.
2. Recipients are normalized, validated, and deduplicated again on the backend.
3. One PostgreSQL `Email` row is created per valid recipient with `SCHEDULED` status.
4. One durable BullMQ delayed job is created per row.
5. Each job uses the email row ID as its deterministic `jobId`.
6. `scheduledAt[i]` is calculated as `startTime + i × delaySeconds`.
7. The email is indexed in Elasticsearch for user-scoped search.

There is no cron-based scheduler. BullMQ delayed jobs are the scheduling mechanism.

## Persistence, rate limiting, and concurrency

### Persistence across restarts

- PostgreSQL is the source of truth for email state and delivery metadata.
- Redis stores durable BullMQ delayed jobs.
- Elasticsearch data is stored in a Docker volume.
- Nothing is flushed on startup.
- A one-time reconciliation checks `SCHEDULED` and `PROCESSING` rows and re-enqueues missing
  BullMQ jobs.
- The worker skips rows already marked `SENT`, preventing normal duplicate processing.

> Like most SMTP systems, exactly-once delivery cannot be guaranteed across an SMTP success
> followed by a process crash before the database update. Deterministic job IDs, unique
> identifiers, and the `SENT` guard make retries converge safely.

### Rate limiting

Two Redis Lua operations keep limits safe across multiple workers:

- **Minimum delay:** reserves `sender:{senderId}:nextSendAt` so sends from one sender are
  spaced by the configured delay.
- **Hourly quota:** atomically increments
  `rate-limit:{senderId}:{YYYY-MM-DD-HH}` only while under the configured limit.

When the hourly limit is reached, the job is moved to the next hour instead of being dropped.
If Slack is connected, the worker sends a live `chat.postMessage` notification.

### Concurrency

`WORKER_CONCURRENCY` controls how many BullMQ jobs one worker can process concurrently.
Redis Lua reservations and quota checks are atomic, so the delay and hourly limit remain safe
when multiple workers are running:

```dotenv
WORKER_CONCURRENCY=5
```

The API embeds one worker. Running `npm run dev:worker` starts an additional worker for
multi-worker testing.

## Feature map

### Backend

| Feature | Implementation |
| --- | --- |
| Scheduler | BullMQ delayed jobs; deterministic `jobId = email.id`; no cron |
| Persistence | Prisma/PostgreSQL email rows, durable Redis jobs, startup reconciliation |
| Rate limiting | Redis Lua minimum-delay reservation and atomic hourly quota |
| Concurrency | Configurable BullMQ worker concurrency with multi-worker-safe Redis operations |
| Delivery | Nodemailer + Ethereal SMTP; stores `sentAt`, `messageId`, and `previewUrl` |
| Reliability | Idempotent `SENT` guard, retries with exponential backoff, invalid-recipient fast fail |
| Authentication | Real Google OAuth with secure httpOnly JWT cookie |
| Search | Elasticsearch recipient/subject/body search scoped to the authenticated user |
| Notifications | Slack OAuth and live hourly-limit messages |
| Operations | Bull Board queue visibility, Pino logs, `/api/health` |

### Frontend

| Feature | Experience |
| --- | --- |
| Login | Google OAuth entry point and authenticated route guard |
| Dashboard | Scheduled and Sent tabs with stable counts, polling refresh, search and states |
| Compose | Sender selection, recipient chips, subject, body editor and delivery controls |
| Recipient lists | CSV/TXT upload, address detection, validation feedback and deduplication |
| Scheduling | Start time, delay between messages, hourly limit and Send Later modal |
| Email tables | Recipient, subject, preview, status and scheduled/sent timing |
| Email details | Message body, status, failure details and Ethereal preview link |
| Integrations | Slack connect/disconnect controls and status feedback |
| UX foundation | Responsive layout, loading indicators, empty/error states, toast feedback |

## Useful commands

| Command | Action |
| --- | --- |
| `npm run install-all` | Install server and client dependencies |
| `npm run dev:server` | Start Express and the embedded worker |
| `npm run dev:worker` | Start an additional BullMQ worker |
| `npm run dev:client` | Start the Vite frontend |
| `npm run build:server` | Build the backend |
| `npm run build:client` | Build the frontend |
| `npm run typecheck` | Typecheck server and client |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Apply/create local development migrations |
| `npm run prisma:seed` | Seed development data |
| `npm run docker:up` | Start Elasticsearch |
| `npm run docker:down` | Stop Docker services |

## OAuth setup

### Google

Create a Web OAuth client in [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
and add this redirect URI:

```text
http://localhost:5000/api/auth/google/callback
```

Set the Google client ID and secret, restart the backend, and open `/login`.

### Slack

Create an app at [api.slack.com/apps](https://api.slack.com/apps), add this redirect URI:

```text
http://localhost:5000/api/slack/callback
```

Grant bot scopes `chat:write`, `channels:read`, and `channels:join`. Add the client ID and
secret to the environment, restart the backend, then use **Connect Slack** in the dashboard.

## Troubleshooting

| Symptom | Likely fix |
| --- | --- |
| Prisma cannot reach the database | Check the Neon URL, pooled connection, and `sslmode=require` |
| Redis is down | Use the Upstash TCP `redis://`/`rediss://` URL, not the REST URL |
| Elasticsearch connection errors | Run `npm run docker:up` and wait for `http://localhost:9200/_cluster/health` |
| Google redirect mismatch | Match the callback URI exactly in Google Cloud Console |
| Slack OAuth error | Check the client credentials, redirect URI, and bot scopes |
| Ethereal authentication failure | Regenerate the Ethereal account and update both env files |
| Bull Board asks for credentials | Use `BULL_BOARD_USERNAME` and `BULL_BOARD_PASSWORD` |
| Port already in use | Stop the conflicting process or change the local port configuration |

For the complete verification checklist and demo scenarios, see [STARTUP.md](STARTUP.md).

---

<p align="center">
  Built as a focused, observable email scheduling slice with durable jobs and honest delivery semantics.
</p>
