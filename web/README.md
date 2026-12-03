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

The Worker does not send email outside production. When running it with
`wrangler dev`, it writes the verification email (including the six-digit code)
to the Worker terminal logs. Use that code on `/verify-email`; production
email delivery uses the Worker’s configured email service.

## Checks

```sh
bun run lint
bun run typecheck
bun run build
```
