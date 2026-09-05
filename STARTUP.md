# STARTUP.md — Complete Local Setup Guide

## 1. Prerequisites

- Node.js 20 LTS+ (`node --version`) and npm 10+ (`npm --version`)
- Docker Desktop running (required for Postgres/Redis/Elasticsearch)
- A Google account (OAuth), a Slack workspace (admin ok), internet access for Ethereal

## 2. Clone / open project

```powershell
cd C:\Users\karthik\OneDrive\Desktop\vikas-assignment
```

## 3. Install dependencies

```powershell
npm --prefix server install
npm --prefix client install
# or: npm run install-all
```

## 4. Configure .env

```powershell
Copy-Item .env.example .env
Copy-Item .env server\.env
Copy-Item client\.env.example client\.env
```

Fill in `.env` **and** `server/.env` (keep them identical; Prisma CLI reads `server/.env`).
Everything else in `.env.example` is already filled — only fill the empties:

- `DATABASE_URL` — your Neon connection string (Neon dashboard > Connect, pooled). Must include `?sslmode=require`.
- `REDIS_URL` — your Upstash Redis **TCP** link (Upstash dashboard > Redis > Connect via TCP/`redis-cli`,
  copy the `redis://` or `rediss://` URL. Do NOT use the HTTPS REST URL — BullMQ needs TCP).
- `SESSION_SECRET` — any long random string (sessions + token encryption; e.g. `openssl rand -hex 32`)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — see § Google below
- `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` — see § Slack below
- `ETHEREAL_SMTP_USER`, `ETHEREAL_SMTP_PASSWORD` — see § Ethereal below (host/port are fixed in code)

## 5. Start Docker services (Elasticsearch only — Postgres is Neon, Redis is Upstash)

```powershell
docker compose up -d
docker compose ps
```

## 6. Verify Neon Postgres

```powershell
npm --prefix server run prisma:migrate
# success = Neon reachable. Or: psql "<your-Neon-DATABASE_URL>" -c "select 1"
```

## 7. Verify Upstash Redis (TCP)

Backend health covers it, or from any redis-cli with your TCP URL:
`redis-cli -u "<your-Upstash-REDIS_URL>" ping` → expect `PONG`.
Do NOT use the Upstash REST URL here.

## 8. Verify Elasticsearch

```powershell
curl http://localhost:9200/_cluster/health
curl http://localhost:9200/emails/_mapping
```

## 9. Prisma generate

```powershell
npm run prisma:generate
```

## 10. Prisma migrations

```powershell
npm run prisma:migrate
# applies server/prisma migrations; creates User/Sender/Email/SlackConnection tables
```

## 11. Seed (optional, dev UI data only)

```powershell
npm run prisma:seed
# creates dev@example.com + 2 senders + sample scheduled/sent/failed emails
# never bypasses Google auth on real routes
```

## 12. Start backend (Terminal 2)

```powershell
npm run dev:server
# Backend: http://localhost:5000 ; Bull Board: http://localhost:5000/admin/queues
```

## 13. Start BullMQ worker (Terminal 3, optional second worker)

The server already runs an embedded worker. Run this for multi-worker testing:

```powershell
npm run dev:worker
```

## 14. Start frontend (Terminal 4)

```powershell
npm run dev:client
# Frontend: http://localhost:5173
```

## 15. Open frontend — http://localhost:5173

## 16. Open Bull Board — http://localhost:5000/admin/queues (basic auth from .env)

## 17. Configure Google OAuth (local)

1. Go to https://console.cloud.google.com/apis/credentials → Create OAuth client (Web application).
2. Authorized redirect URI: `http://localhost:5000/api/auth/google/callback`
3. Copy Client ID + Secret into `.env` + `server/.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback`).
4. Restart backend, open http://localhost:5173/login → Login with Google → consent → redirected to /dashboard.
5. Dashboard shows name/email/avatar from `/api/auth/me`.

## 18. Configure Slack OAuth (local)

1. Go to https://api.slack.com/apps → Create New App (From scratch).
2. OAuth & Permissions → Redirect URL: `http://localhost:5000/api/slack/callback`
3. Scopes (Bot): `chat:write`, `channels:read`, `channels:join`.
4. Copy Client ID + Secret into `.env` + `server/.env` (`SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`,
   `SLACK_REDIRECT_URI=http://localhost:5000/api/slack/callback`).
5. Restart backend. Dashboard → Connect Slack → authorize → `?slack=connected`.
6. Test: set Hourly Limit = 3, schedule 5 emails → after 3 sends the channel receives:
   "Email rate limit reached: ... deferred to the next available hour."
7. Disconnect/reconnect from the dashboard; future notifications work without redeploy.
   If Slack is disconnected, limit-hits are silently skipped (job never fails because of Slack).

## 19. Configure Ethereal (no real mailbox needed)

Option A (helper):

```powershell
npm --prefix server run ethereal:create
# prints ETHEREAL_SMTP_USER/PASSWORD + https://ethereal.email login (host/port are fixed in code)
```

Option B: open https://ethereal.email/create manually.
Put values into `.env` + `server/.env`, restart backend. Each `Sender` row falls back to these
credentials unless it has its own. Sent mail appears at https://ethereal.email/messages;
the app also stores the per-email `previewUrl` (visible in email detail).

## 20. Elasticsearch setup notes

- URL: `ELASTICSEARCH_URL=http://localhost:9200`, index: `ELASTICSEARCH_INDEX=emails`.
- Index + mappings are auto-created at backend startup (`ensureEmailIndex`); never wiped on boot.
- Verify: `curl http://localhost:9200/emails/_count`
- Recreate in dev only: `curl -X DELETE http://localhost:9200/emails` then restart backend.

## 21. Redis / BullMQ notes

- Redis: Upstash TCP `REDIS_URL` (`rediss://...`). BullMQ queue `email-send`, deterministic `jobId = email.id`.
- Verify: Bull Board + `GET /api/health` shows `redis: up`.
- Workers: embedded in server + optional `npm run dev:worker`; concurrency = `WORKER_CONCURRENCY`.
- No cron anywhere for scheduling (only 10s dashboard polling for refresh).

## 22. Test email scheduling (Demo 2)

1. Login → Compose. From = your sender. Type 1 address + Enter, or Upload List (.csv/.txt).
2. Confirm "N email addresses detected". Subject/body, delay 2, hourly limit 3, Send Later → pick time → Done → Send.
3. Bull Board shows delayed jobs; worker processes them; Ethereal preview URL appears in Sent detail.

## 23. Test restart persistence (Demo 8)

1. Schedule emails 10+ min in the future. Confirm delayed in Bull Board.
2. Stop backend (Ctrl+C), `docker compose stop` NOT needed (volumes persist).
3. Start backend again. Delayed jobs still listed, fire on time, SENT rows not resent.
4. Startup reconciliation log: "Startup reconciliation restored jobs" only if orphans existed.

## 24. Test rate limiting

Set hourly limit = 3, schedule 5. Expect 1–3 SENT, 4–5 rescheduled (`SCHEDULED`,
`delay ≈ msUntilNextHour`). Upstash check: `GET rate-limit:{senderId}:{YYYY-MM-DD-HH}` (=3) via
`redis-cli -u "<REDIS_URL>"`. Slack message arrives if connected.

## 25. Test Elasticsearch search

Dashboard search box (debounced) calls `GET /api/emails/search?q=`. Try recipient fragment,
subject word, body word. Only your userId's docs return. Direct API:
`curl -b cookies.txt "http://localhost:5000/api/emails/search?q=alice"`.

## 26. Troubleshooting

| Symptom | Fix |
|---|---|
| `P1001: Can't reach database` | Wrong/expired Neon `DATABASE_URL` — re-copy pooled URL with `?sslmode=require`, update both `.env` files |
| `ECONNREFUSED`/Redis `down` | Wrong Upstash URL (REST instead of TCP?) — use the TCP `rediss://` link, update both `.env` files |
| ES `ENOTFOUND`/search fallback | `docker compose up -d elasticsearch`, wait 30s (single-node bootstrap), check `/_cluster/health` |
| Google `redirect_uri_mismatch` | Redirect URI must exactly match console entry |
| Slack `invalid_client` | Wrong ID/secret or redirect URI; re-copy, restart backend |
| SMTP `Connection timeout` on Render (jobs stuck Active ~2 min) | Render blocks outbound SMTP ports — no SMTP provider can work there. Set `BREVO_API_KEY` + `MAIL_FROM` (verified Brevo sender) in the Render dashboard env and redeploy; the server logs `emailProvider: brevo-https` on boot and sends over HTTPS (port 443) instead. Local dev without the key keeps using Ethereal SMTP. |
| Ethereal auth fail | Regenerate account, update `server/.env`, restart |
| Bull Board 401 | Use `BULL_BOARD_USERNAME/PASSWORD` via browser basic-auth prompt |
| Prisma `DATABASE_URL` missing | Copy root `.env` → `server/.env` |
| Port in use (5000/5173/9200) | Stop conflicting process or change port in `.env`/compose |
| `npm run typecheck` fails | Run `npm run install-all` first; keep Prisma client+CLI both at 5.14.0 |

## Exact command map (must match package.json)

- `npm run install-all`, `npm run dev:client`, `npm run dev:server`, `npm run dev:worker`,
  `npm run build:client`, `npm run build:server`, `npm run typecheck`,
  `npm run prisma:generate`, `npm run prisma:migrate`, `npm run prisma:seed`,
  `npm run docker:up` (= `docker compose up -d`), `npm run docker:down`.

## Trade-off honesty (distributed systems)

Postgres + Redis + SMTP cannot commit atomically. If the process crashes after Ethereal accepts
the message but before Postgres flips to SENT, the retry can send once more. Deterministic job IDs,
the SENT guard, and unique idempotency keys make everything else safe — but mathematical
exactly-once across an external SMTP send + crash is not claimed.
