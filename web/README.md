# Uptime Monitor — web

Next.js App Router frontend for Uptime Monitor. Phase 1 covers the landing page with a
free, one-off URL check, signup, login, and a protected account page. It does not
contain the monitor dashboard, incidents, or email verification screens yet.

## Run locally

The frontend talks to the Worker API, so both processes must be running.

1. Start the Worker from the repository root:

   ```bash
   pnpm dev # wrangler dev, listens on http://localhost:8787
   ```

   The Worker needs its own configuration (`.dev.vars`, database, and rate-limit
   bindings) as described in the root README.

2. Start the web app in this directory:

   ```bash
   cd web
   pnpm install
   cp .env.example .env.local # optional: same value as the default
   pnpm dev # http://localhost:3000
   ```

The API base URL defaults to `http://localhost:8787/api/v1`. To point the browser at
a different Worker, set `NEXT_PUBLIC_API_BASE_URL` in `web/.env.local`. Only
`NEXT_PUBLIC_*` variables are exposed to browser code; do not put secrets there.

## Routes

| Route | What it does |
| --- | --- |
| `/` | Product explanation and the free `POST /monitors/check/try` widget |
| `/signup` | Creates an account with `POST /auth/signup`, stores the token, goes to `/me` |
| `/login` | Signs in with `POST /auth/login`, stores the token, goes to `/me` |
| `/me` | Loads `GET /auth/me` with the stored bearer token; redirects to `/login` when unauthenticated |

All API responses use the Worker envelope
`{ success, message, errors, data }`; the typed client in `lib/api.ts` unwraps it and
turns failures into `ApiError` instances with the HTTP status and server errors.
The JWT is kept in `localStorage` by `lib/auth.ts` — there is no cookie session yet.

## Checks

```bash
pnpm lint
pnpm build
```

## Project layout

- `app/` — routes, root layout, and global design tokens
- `components/` — header, footer, check widget, auth form, account view
- `lib/api.ts` — typed fetch wrapper, endpoint helpers, field-error parsing
- `lib/auth.ts` — localStorage token helpers
