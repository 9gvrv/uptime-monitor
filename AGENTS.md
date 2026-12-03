# Agent guidance

## Project overview

This repository contains two TypeScript services:

- The main uptime-monitor API is a Hono app running as a Cloudflare Worker. It uses Neon’s HTTP PostgreSQL driver through Drizzle ORM.
- `services/cert-check/` is a separate Node 24 + Hono service. The Worker calls it to inspect TLS certificates because Workers cannot access the peer certificate directly. It has its own package manifest, pnpm lockfile, tests, and build output.

Use the root `pnpm-lock.yaml` for the Worker and the lockfile under `services/cert-check/` for the certificate service. Avoid introducing a dependency or workflow change in one service that unintentionally changes the other.

## Source map

- `src/worker.ts` — Worker fetch and scheduled entry point.
- `src/app.ts`, `src/api/` — Hono app, middleware setup, health and versioned API routers.
- `src/modules/{auth,groups,monitors,users,certificates,stats}/` — feature routers, validation schemas, and Drizzle table definitions.
- `src/middleware/` — authentication, rate limiting, and verified-email enforcement.
- `src/lib/` — shared API responses/errors, website checking, email and OTP handling, incidents, logging, pagination, and monitor-check orchestration.
- `src/db/` — Neon/Drizzle client and database retry helpers.
- `src/cron.ts` — scheduled HTTP health checks.
- `src/certificateCron.ts` — scheduled TLS checks through the external service.
- `src/retentionCron.ts` — daily rollup and bounded deletion of old raw health checks.
- `drizzle/` — generated SQL migration history; preserve existing migration files.
- `tests/` — root Vitest tests and Worker test helpers.
- `services/cert-check/src/` — standalone service implementation and Node test files.
- `Docs/API-Reference.md` — API route and response reference.

## Local commands

Run from the repository root unless noted:

```sh
pnpm install
pnpm dev                   # Wrangler local Worker
pnpm exec vitest run       # Root tests once (pnpm test starts Vitest)
pnpm check                 # Biome format/lint checks
pnpm build                 # Generate Worker types and run TypeScript type-check
pnpm deploy:dry-run        # Validate the Worker bundle without deploying
```

Certificate-check service commands run in its directory:

```sh
cd services/cert-check
pnpm install --frozen-lockfile
pnpm test                  # Node test runner; tests should not make network calls
pnpm build                 # TypeScript build to dist/
```

Use the narrowest relevant tests/checks first. For Worker tests, use the existing Vitest setup and mock external network/email/database behavior where appropriate. For the certificate service, preserve its Node test runner rather than adding its tests to root Vitest.

## Conventions

- Keep strict TypeScript types and follow nearby patterns. Source uses ESM imports with `.js` extensions, even in `.ts` files.
- Biome is the formatter/linter: two-space indentation, double quotes, semicolons, trailing commas, and an 80-column target. Prefer `pnpm check` to formatting the entire repository unnecessarily.
- Validate request input with the existing Zod schemas and return API errors through the established `ApiError`/response helpers.
- Keep database ownership checks in user-scoped queries; monitor and group data must not be accessible across users.
- Keep shared health-check behavior in `src/lib/runMonitorCheck.ts`; scheduled and manual monitor checks should reuse it rather than duplicate check, persistence, incident, or rescheduling logic.
- Scheduled work is dispatched by the cron expressions in `wrangler.jsonc`. Keep those expressions and the corresponding constants/dispatch logic in sync.
- Tests should be deterministic: use the existing fake DB helpers, mock network calls, and fake timers when time affects behavior.

## Database and deployment safety

- When changing a Drizzle schema, update the feature schema and generate a new migration with `pnpm db:generate`. Do not rewrite or delete migrations that have already been applied. Review generated SQL, then use the documented local/production migration workflow.
- Never point migration or Studio commands at production unless explicitly required. `pnpm db:migrate:prod` and `pnpm db:studio:prod` use `.env.production`; confirm the intended target before running them. Do not drop/recreate production data as a migration workaround.
- Do not read, print, or commit secret-bearing files such as `.dev.vars` or `.env.production`. Use `.dev.vars.example` to understand local configuration, and keep credentials in the appropriate Worker/service secret bindings.
- Do not deploy or change Cloudflare/Render production resources unless the task explicitly asks for it.
- Changes to URL checks or certificate-check input handling can create SSRF exposure. Preserve validation and private/reserved-address protections; do not broaden allowed destinations without a deliberate security review and tests.
- The certificate service authenticates `/check` with `x-cert-check-secret`; keep comparisons timing-safe and fail closed when the secret is missing.

## Documentation

Update `Docs/API-Reference.md` when public routes, request/response shapes, or access requirements change. Check `README.md` for setup/deployment guidance, but verify implementation details against current source when documentation and code disagree.
