# Uptime Monitor — web

Next.js App Router frontend for Uptime Monitor. It includes a public landing page with
a free one-off URL check, signup, login, an account page, and an authenticated app
shell with a monitors dashboard and an add-monitor form. Incident history, monitor
editing, charts, and email verification screens are not in the frontend yet.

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
| `/dashboard` | Protected app shell: lists monitors and their summaries, with empty/loading/error states |
| `/dashboard/monitors/new` | Protected form that calls `POST /monitors` and returns to the dashboard |

The dashboard routes share an authenticated sidebar layout. The token is read from
`localStorage` on the client; a 401 clears it and returns to `/login`. Monitor routes on
the Worker require a verified email, so an unverified account gets a clear 403 notice
instead of a broken page. Email verification itself is not available in this frontend
yet.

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

- `app/(public)/` — landing, auth, and account pages with the public header/footer
- `app/dashboard/` — authenticated app layout, monitors overview, and add-monitor route
- `components/` — public chrome, check widget, auth form, app shell, monitor views
- `lib/api.ts` — typed fetch wrapper, endpoint helpers, field-error parsing
- `lib/auth.ts` — localStorage token helpers
- `lib/types.ts` — monitor and summary shapes shared by the app routes
