# Uptime Monitor web

The public site and auth UI use Next.js 16.5 with Bun. The Worker remains the
source of truth for monitoring and account data.

## Local development

```sh
bun install --frozen-lockfile
cp .env.example .env.local
bun run dev
```

The site runs at `http://localhost:3000`. `NEXT_PUBLIC_API_URL` points to the
Worker and defaults to `http://localhost:8787`. Try-it checks call that Worker
directly from the browser; signup and login are handled by same-origin Next.js
route handlers that keep the JWT in an HttpOnly session cookie.

Keep local credentials in ignored `.env.local` files. Do not commit them.

## Email verification in development

The Worker defaults to `EMAIL_TRANSPORT=log` in development and tests, so it
never sends email and prints only one `[dev-email] to=... code=......` line.

1. Start the Worker with `pnpm dev` in the repository root.
2. Start this app with `bun run dev` in `web/`.
3. Sign up, read the six-digit code in the Worker terminal, and enter it on
   `/verify-email`.

To opt into real local delivery, set `EMAIL_TRANSPORT=gmail` in the root
`.dev.vars` and configure the Gmail OAuth credentials and sender address.
Production defaults to Gmail; the Worker rejects log transport in production.

## Cloudflare deployment

This app uses server-side route handlers for auth and the API proxy, so deploy it
as a Cloudflare Worker rather than a static Pages export. Vinext is initialized
alongside Next.js; `bun run build:vinext` checks the Worker build locally. Its
persistent data cache uses the `VINEXT_KV_CACHE` Workers KV binding configured in
`vite.config.ts` and `cloudflare.config.ts`.

For Cloudflare Workers Builds, configure:

- Root directory: `/web`
- Build command: leave empty; the deploy script builds the app
- Deploy command: `bun run deploy:vinext`
- Preview command: `bunx vinext-cloudflare previews deploy`

Set `NEXT_PUBLIC_API_URL` as a **build variable** for production and preview,
using the API Worker base URL (for example,
`https://uptime-monitor.zgaurav713.workers.dev`). It is public and is inlined at
build time, so it must be present when `bun run deploy:vinext` runs, not just at
request time. A production build without it fails with a clear
`NEXT_PUBLIC_API_URL is not configured` error instead of silently calling
`localhost`. Set `BUN_VERSION=1.4.4` only if you want to pin the build image's
Bun version. Keep API database, JWT, and email secrets on the API Worker.

### Calling the API Worker from the web Worker

The web Worker calls the API through its public URL. Both Workers live on the
same `*.workers.dev` zone, and Cloudflare rejects same-zone Worker-to-Worker
fetches with `error code: 1042` unless the caller enables the
`global_fetch_strictly_public` compatibility flag. That flag is set in
`cloudflare.config.ts`; keep it when changing the Worker configuration. (The
alternative is a service binding, but this app also calls the API directly from
the browser for try-it checks, so the public URL must stay configured.)

### Troubleshooting

- **Signup says "The API returned an invalid response."** The web Worker reached
  a non-JSON response from the API. Check that `NEXT_PUBLIC_API_URL` is set as a
  build variable and that `global_fetch_strictly_public` is present. Without
  them the fetch returns `error code: 1042` or `1003` (localhost).
- **Login says the details are wrong when they are not.** A 401 is the only
  credentials error; other failures now show the upstream message.
- **No verification email.** The API Worker sends the code; confirm the API's
  `EMAIL_FROM` matches the Gmail account behind `GMAIL_REFRESH_TOKEN`, check
  spam/promotions, and remember that Google OAuth apps in Testing mode expire
  refresh tokens after about seven days. The API logs `Gmail rejected email` /
  `Gmail token request rejected` when this is the cause.

## Checks

```sh
bun run lint
bun run typecheck
bun run build
```
