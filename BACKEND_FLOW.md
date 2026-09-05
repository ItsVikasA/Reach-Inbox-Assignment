# Backend Flow (End to End)

## Boot (`server/src/server.ts`)

1. Validate env (`config/env.ts`, Zod — fails fast with a clear error).
2. Connect Postgres (Neon), Redis (Upstash TCP), Elasticsearch; create the `emails` index if missing.
3. One-time startup reconciliation: re-enqueue any `SCHEDULED` rows missing their BullMQ job (idempotent, not cron).
4. Start the embedded BullMQ worker + Express app.

## Auth (real Google OAuth)

`GET /api/auth/google` → Google consent → `GET /api/auth/google/callback` → exchange code for
tokens → fetch profile → upsert `User` → ensure a default Ethereal `Sender` → set httpOnly JWT
cookie → redirect to dashboard. `GET /api/auth/me` returns name/email/avatar; `POST /api/auth/logout`
clears the cookie. All API routes below go through `requireAuth`.

## Schedule (`POST /api/emails/schedule`)

1. Zod validation + sender-ownership check + `startTime` parse.
2. Recipients revalidated server-side (trim, lowercase, format-check, dedupe) — frontend parsing is UI-only.
3. One `Email` row per recipient (`SCHEDULED`, `scheduledAt[i] = startTime + i × delaySeconds`).
4. One durable BullMQ delayed job per row, deterministic `jobId = email.id`, `delay = scheduledAt − now`; `bullJobId` stored back on the row.
5. Each email indexed in Elasticsearch (`SCHEDULED`).
6. Response: `{ batchId, scheduled, valid, invalid, duplicatesRemoved, … }`.

## Worker (`workers/emailWorker.ts`, concurrency = `WORKER_CONCURRENCY`)

For each job:

1. Load `Email` + `Sender`. If `SENT` → return (never resend). Mark `PROCESSING`.
2. **Min delay** (Redis Lua, multi-worker safe): `allowed = max(now, GET sender:{id}:nextSendAt)`,
   `SET nextSendAt = allowed + delay`. If `allowed` is in the future → re-add job with that delay, keep `SCHEDULED`.
3. **Hourly quota** (Redis Lua, atomic): `INCR rate-limit:{senderId}:{YYYY-MM-DD-HH}` only if under limit
   (TTL ~2h). If over → re-add job with delay until next hour, keep `SCHEDULED`, fire Slack notify.
4. **Send** via Ethereal SMTP (Nodemailer). Success → `SENT` + `sentAt` + `previewUrl`/`messageId`,
   update Elasticsearch. Invalid recipient → `FAILED` (no infinite retry). Transient SMTP error →
   BullMQ exponential-backoff retry (5 attempts), then `FAILED`.

## Search / lists

- `GET /api/emails/scheduled`, `/sent`, `/:id` — Postgres, scoped to the user, paginated, no secrets returned.
- `GET /api/emails/search?q=` — real Elasticsearch `multi_match` on recipient/subject/body,
  always filtered by `userId`.

## Slack (real OAuth + real API call)

`GET /api/slack/connect` → Slack authorize → `/callback` → encrypted token stored in
`SlackConnection`. On hourly-limit hit the worker calls live `chat.postMessage`
(`integrations/slack/slack.ts`). Disconnected → silently skipped, job never fails because of Slack.

## Observe / survive restarts

- Bull Board: `/admin/queues` (basic auth) — delayed / waiting / active / completed / failed.
- `GET /api/health` — Postgres / Redis / Elasticsearch status.
- PG (Neon) + Redis (Upstash) + ES (Docker volume) persist; nothing is flushed on boot, so delayed
  jobs survive restarts and `SENT` rows are never resent.

## Honest trade-off

Postgres + Redis + SMTP can't share one transaction: a crash between SMTP-accepted and DB-commit can
cause one duplicate send on retry. Deterministic job IDs, the `SENT` guard, and unique
`idempotencyKey`/`bullJobId` make everything else converge safely — exactly-once is not claimed.
