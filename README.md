# uptime-monitor

A simple uptime monitoring API built with Hono, Drizzle ORM and PostgreSQL
(Neon). Runs on **Cloudflare Workers** — locally through `wrangler dev` and in
production on Cloudflare.

## Stack

- [Hono](https://hono.dev) — HTTP framework
- [Drizzle ORM](https://orm.drizzle.team) — schema + migrations
- [Neon serverless driver](https://neon.tech/docs/serverless/serverless-drivers) — HTTP Postgres
- [Zod](https://zod.dev) — env/config + request validation
- [bcryptjs](https://github.com/dcodeIO/bcrypt.js) — pure-JS password hashing
- TypeScript, bundled and served by Wrangler
- Vitest for tests

## Requirements

- Node.js 24+ — only to run the `pnpm`, Wrangler and Drizzle CLIs. The
  application itself runs on Workerd (`wrangler dev` locally, Cloudflare in
  production).
- pnpm
- A PostgreSQL database (Neon)
- A Cloudflare account (for deployment)

> **Note:** password hashing uses bcrypt cost 4 (`SALT_ROUNDS` in
> `src/modules/auth/security.ts`), which fits the Workers Free plan. Raising it
> to 10–12 gives stronger hashes but needs a paid plan (the Free plan's 10 ms
> CPU limit is too small).

## Setup (local)

```bash
pnpm install
pnpm cf:types                    # generate Worker binding types
cp .dev.vars.example .dev.vars   # then fill in the values
pnpm db:migrate                  # apply migrations
pnpm dev                         # wrangler dev on http://localhost:8787
```

`pnpm dev` runs the Worker in Workerd, the same runtime Cloudflare uses in
production. It reads local bindings from `.dev.vars`; non-secret values live in
the `vars` block of `wrangler.jsonc`.

`pnpm db:migrate` applies migrations with `drizzle-kit` and loads `.dev.vars`
by default, so there is only one local environment file to maintain.

### Email verification in development

The default `EMAIL_TRANSPORT=log` (also the default for tests) never sends mail.
For a local verification flow:

1. Run `pnpm dev` in one terminal to start `wrangler dev`.
2. Run `cd web && bun run dev` in another terminal.
3. Sign up in the web app. The Worker terminal prints one `[dev-email]` line
   containing the six-digit code.
4. Enter that code on `/verify-email`; it expires after 10 minutes and works
   once.

To send real email locally, uncomment `EMAIL_TRANSPORT=gmail` in `.dev.vars`
and provide valid Gmail OAuth credentials and `EMAIL_FROM`. Production defaults
to Gmail and rejects the log transport.

## Deploying to Cloudflare Workers

`wrangler.jsonc` is already configured (`main: src/worker.ts`,
`nodejs_compat`).

1. Log in and set the Worker secrets (they are never written to the config file):

   ```bash
   pnpm wrangler login
   pnpm wrangler secret put DATABASE_URL
   pnpm wrangler secret put JWT_SECRET
   pnpm wrangler secret put GMAIL_CLIENT_ID
   pnpm wrangler secret put GMAIL_CLIENT_SECRET
   pnpm wrangler secret put GMAIL_REFRESH_TOKEN
   pnpm wrangler secret put EMAIL_FROM
   ```

   The Gmail values come from a Google Cloud OAuth2 client with the Gmail API
   enabled and the `gmail.send` scope. Generate the refresh token once with the
   OAuth 2.0 Playground, using your OAuth client ID/secret. `EMAIL_FROM` must be
   your Gmail address (or a verified “Send as” alias). See
   [Email delivery](#email-delivery).

2. Create a gitignored `.env.production` containing only the production
   connection string, then apply migrations:

   ```dotenv
   DATABASE_URL='postgresql://...'
   ```

   ```bash
   pnpm db:migrate:prod
   ```

   The migration tooling runs from the CLI (not from the Worker), so production
   migrations still require the `drizzle-kit` command. It prints the target
   database host before applying anything, so you can confirm it is the
   production branch.

3. Deploy:

   ```bash
   pnpm deploy
   ```

   Validate the bundle without publishing first:

   ```bash
   pnpm deploy:dry-run
   ```

Non-secret settings (`APP_NAME`, `APP_VERSION`, `NODE_ENV`, `LOG_LEVEL`) live in
the `vars` block of `wrangler.jsonc`. Logs are enabled through Workers
observability and can be streamed with `pnpm wrangler tail`.

## Environment variables

| Variable              | Required | Default                      | Description                                                        |
| --------------------- | -------- | ---------------------------- | ------------------------------------------------------------------ |
| `APP_NAME`            | yes      | —                            | App name returned by the API                                       |
| `APP_VERSION`         | yes      | —                            | App version returned by the API                                    |
| `DATABASE_URL`        | yes      | —                            | PostgreSQL connection string                                       |
| `JWT_SECRET`          | yes      | —                            | HMAC secret used to sign JWTs                                      |
| `GMAIL_CLIENT_ID`     | prod     | —                            | OAuth2 client ID for the Gmail API                                 |
| `GMAIL_CLIENT_SECRET` | prod     | —                            | OAuth2 client secret for the Gmail API                             |
| `GMAIL_REFRESH_TOKEN` | prod     | —                            | Long-lived OAuth2 refresh token (`gmail.send`)                     |
| `EMAIL_FROM`          | prod     | —                            | Gmail sender address used by `sendEmail()`                         |
| `EMAIL_TRANSPORT`     | no       | `log` dev/test, `gmail` prod | `log` prints the OTP line; `gmail` sends through Gmail API         |
| `OTP_SECRET`          | no       | derived from `JWT_SECRET`    | Optional HMAC key override for verification codes                  |
| `CERT_CHECK_URL`      | no       | —                            | Base URL of the external certificate checker (e.g. `https://…/`)   |
| `CERT_CHECK_SECRET`   | no       | —                            | Shared secret sent to the certificate checker                      |
| `NODE_ENV`            | no       | `development`                | `development` / `test` / `production`                              |
| `LOG_LEVEL`           | no       | `info`                       | `fatal` / `error` / `warn` / `info` / `debug` / `trace` / `silent` |

- Locally these come from `.dev.vars` (secrets) and `wrangler.jsonc` `vars`
  (non-secrets). `wrangler dev` loads them into `c.env`.
- In production they come from Cloudflare secrets and `wrangler.jsonc` `vars`.
- The migration and Studio commands load `.dev.vars` by default, or
  `.env.production` when `ENV_FILE=.env.production` is set.

### Email delivery

`sendEmail()` in `src/lib/email.ts` is the single outbound client: OTP codes now,
incident notifications later. Gmail delivery uses the Gmail API over HTTPS (SMTP
is not available in Workers). The default `log` transport is used in development
and tests; it prints one `[dev-email] to=... code=......` line and never logs the
message body. Production defaults to Gmail and rejects `EMAIL_TRANSPORT=log`.
Set `EMAIL_TRANSPORT=gmail` in `.dev.vars` to opt into real local delivery.

For Gmail setup: create a Google Cloud project, enable the Gmail API, configure
an External OAuth consent screen with your address as a Test user, create a
Desktop-app OAuth client, and use the OAuth 2.0 Playground with the
`https://www.googleapis.com/auth/gmail.send` scope to generate a refresh token.
While the consent screen is in Testing, refresh tokens expire after about seven
days; regenerate the token and re-run `wrangler secret put GMAIL_REFRESH_TOKEN`
when sends start returning 502. Personal Gmail accounts allow roughly 500
messages/day, which is ample for this project.

## Environments and migrations

Do not comment database URLs in and out of one file. Use one file per target:

| File               | Used by                                           | Contents                                       |
| ------------------ | ------------------------------------------------- | ---------------------------------------------- |
| `.dev.vars`        | `pnpm dev`, `pnpm db:migrate`, `pnpm db:studio`   | Local DB + app secrets                         |
| `.env.production`  | `pnpm db:migrate:prod`, `pnpm db:studio:prod`     | Production DB only (gitignored)                |
| Cloudflare secrets | the deployed Worker                               | Production DB URL, JWT and Gmail OAuth secrets |
| `wrangler.jsonc`   | local Worker (`wrangler dev`) and deployed Worker | Non-secret `vars`                              |

Typical flow after changing a schema:

```bash
pnpm db:generate      # write the SQL migration from src/modules/**/schema.ts
pnpm db:migrate       # apply it to the local/dev branch
pnpm db:migrate:prod  # apply it to the production branch
pnpm deploy           # deploy the Worker
```

### Troubleshooting: `relation "..." already exists`

Drizzle decides what to run from `drizzle.__drizzle_migrations` (it matches the
migration **folder name**). If a database already has the tables but that table
is empty, Drizzle tries to re-run the first migration and hits
`relation "monitors" already exists`.

This usually means the schema was created by something other than
`drizzle-kit migrate` (for example `drizzle-kit push`, or a Neon branch whose
schema came from a database without migration history). The fix is to
**baseline**: insert a row for the migration that already matches the existing
schema, then run migrate normally so only the pending migrations are applied.
Never drop/recreate production tables to work around this.

## Scripts

| Script                 | Description                                         |
| ---------------------- | --------------------------------------------------- |
| `pnpm dev`             | Start the Worker locally with `wrangler dev`        |
| `pnpm deploy`          | Deploy to Cloudflare Workers                        |
| `pnpm deploy:dry-run`  | Bundle the Worker without deploying                 |
| `pnpm cf:types`        | Generate Worker binding types with `wrangler types` |
| `pnpm build`           | Type-check the source with `tsc --noEmit`           |
| `pnpm test`            | Run the test suite                                  |
| `pnpm db:generate`     | Generate a migration from schema changes            |
| `pnpm db:migrate`      | Apply pending migrations to the local/dev database  |
| `pnpm db:migrate:prod` | Apply pending migrations to production              |
| `pnpm db:studio`       | Open Drizzle Studio for the local/dev database      |
| `pnpm db:studio:prod`  | Open Drizzle Studio for production                  |

## Endpoints

- `GET /` — returns the app name and version
- `GET /health` — pings the database
- `POST /api/v1/auth/signup` — returns a JWT and `emailVerified: false`
- `POST /api/v1/auth/login` — returns a JWT and `emailVerified`
- `GET /api/v1/auth/me` — requires `Authorization: Bearer <token>`
- `POST /api/v1/auth/email/request-code` — JWT required, 60s resend cooldown
- `POST /api/v1/auth/email/verify` — JWT required, body `{ "code": "123456" }`
- `/api/v1/monitors/*`, `/api/v1/groups/*` — JWT **and** a verified email
- `GET /api/v1/monitors/:id/certificate` — latest TLS snapshot (including
  `daysRemaining` and `expiringSoon`), `null` until the first check runs
- `PUT /api/v1/monitors/:id` with `{ "certificateCheckEnabled": false }` — opt
  a monitor out of certificate checks

With the default `EMAIL_TRANSPORT=log`, verification codes are printed by
`wrangler dev` instead of being sent through Gmail. Existing accounts were
backfilled as verified by the email-verification migration, so they keep working
after enforcement.

## Project structure

```
src/
  worker.ts             Cloudflare Worker entry point (fetch + scheduled)
  app.ts                Hono app (middleware + routes)
  cron.ts               scheduled handler: due monitors -> runMonitorCheck
  certificateCron.ts    hourly handler: due HTTPS monitors -> cert service
  config.ts             env/bindings validation (zod)
  lib/runMonitorCheck.ts  shared check flow (fetch -> insert -> reschedule)
  lib/email.ts          single outbound email client (Gmail API / dev logging)
  lib/emailVerification.ts  OTP generation, HMAC hashing and verification
  lib/logger.ts         Worker-compatible JSON logger
  db/connection.ts      lazily-cached Drizzle client (Neon HTTP)
  db/dbUtils.ts         retry/error helpers
  middleware/rateLimit.ts  Cloudflare rate-limiting binding middleware
  middleware/verifiedEmail.ts  403 gate for monitors/groups
  modules/
    users/schema.ts     users + email_verification_code tables
    monitors/schema.ts  monitors table (+ certificate scheduling columns)
    certificates/schema.ts  latest certificate snapshot per monitor
    certificates/validationSchema.ts  external response + API response schemas
drizzle/                generated SQL migrations
services/cert-check/    standalone Node + Hono TLS checker (deployed on Render)
render.yaml             Render Blueprint for the certificate checker
wrangler.jsonc          Worker config (entry, vars, rate limiting, compatibility)
.dev.vars.example       local Worker secrets template
```

### Runtime

`src/worker.ts` is the only entry point. Its default export handles both HTTP
traffic (through the Hono app) and the two `scheduled` cron triggers declared in
`wrangler.jsonc`. The per-minute tick (`* * * * *`) loads active monitors whose
`next_check_at` has passed and runs them through `runMonitorCheck` — the same
runner used by `POST /api/v1/monitors/:id/check`. That runner also advances
`next_check_at` by the monitor's `interval_seconds` and sets `last_checked_at`.
The hourly tick (`7 * * * *`) runs the certificate checks described below.
Configuration and bindings are read from `env`/`c.env`.

### TLS certificate checks

Workers cannot inspect a TLS peer certificate, so certificate checks are done by
a small stateless Node + Hono service in `services/cert-check/`, deployed on
Render (see `render.yaml`). It accepts a hostname, performs the TLS handshake
itself, and returns the certificate facts plus a `valid` / `invalid` / `error`
status. The Worker is the only component that writes to Postgres:

- Only active, `certificateCheckEnabled` monitors with an `https://` URL are
  checked, at most once a day (`next_certificate_check_at`). The hourly cron
  processes up to 10 due monitors per tick.
- `certificate_checks` stores one **latest snapshot** per monitor (upserted by
  `monitor_id`). `daysRemaining` and `expiringSoon` (≤ 30 days) are computed in
  `GET /:id/certificate`, not stored.
- A failed TLS verification is a real result (`invalid` / `error`) and is saved.
  A failed _call to the service_ is not: the monitor is retried in 15 minutes,
  so a cold Render instance never overwrites a good snapshot with a transport
  error. Requests allow 90 seconds because a Free Render instance takes about a
  minute to wake after 15 minutes idle.
- Email alerts are intentionally **not** sent yet; clients can act on
  `expiringSoon`. Adding notification preferences and dedupe is a separate
  feature.

To enable it: create the Render service from `render.yaml`, set its
`CERT_CHECK_SECRET`, then set the Worker secrets:

```bash
wrangler secret put CERT_CHECK_URL    # e.g. https://cert-check-service.onrender.com
wrangler secret put CERT_CHECK_SECRET # same value as the Render secret
```

Apply the generated migration with `pnpm db:migrate` (and `pnpm db:migrate:prod`)
before deploying. Details of the service's API and local setup are in
`services/cert-check/README.md`.
