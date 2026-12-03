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

## Checks

```sh
bun run lint
bun run typecheck
bun run build
```
