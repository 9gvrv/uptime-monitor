# cert-check-service

Small stateless Node 24 service that inspects a TLS peer certificate. Cloudflare
Workers cannot read the peer certificate, so the Worker calls this service over
HTTPS. Deployed on Render's free plan.

## Run locally

```bash
cd services/cert-check
pnpm install --frozen-lockfile
CERT_CHECK_SECRET=local-dev-secret pnpm dev
```

The service has its own `pnpm-workspace.yaml` and `pnpm-lock.yaml` so Render can
install it independently of the Worker project at the repository root. `npm`
works too, but pnpm with the committed lockfile is what Render uses.

Other useful commands:

```bash
pnpm test             # node:test, no network calls
pnpm build            # tsc -> dist/
CERT_CHECK_SECRET=local-dev-secret pnpm start
```

`CERT_CHECK_SECRET` is required. The process refuses to start when it is unset
(fail closed). `PORT` is optional and defaults to `3000` (Render injects it).

## API

### `GET /health`

No authentication. Returns `{ "status": "ok" }`. Used by Render health checks
and keep-warm pings.

### `POST /check`

Requires header `x-cert-check-secret: <CERT_CHECK_SECRET>` and
`content-type: application/json`.

Request body:

```json
{ "host": "example.com", "port": 443 }
```

`host` must be a bare hostname or IP literal (no URL, credentials, whitespace or
embedded port), at most 253 characters. `port` is optional and must be `443`.
Invalid input returns a `400` JSON error.

Success (`200`):

```json
{
  "status": "valid",
  "subject": "/C=US/O=Example/CN=example.com",
  "issuer": "/C=US/O=Example CA/CN=Example CA",
  "serialNumber": "00a1b2c3d4e5f6",
  "fingerprintSha256": "AA:BB:CC:...",
  "validFrom": "2026-01-01T00:00:00.000Z",
  "validTo": "2026-12-31T23:59:59.000Z",
  "protocol": "TLSv1.3",
  "errorCode": null,
  "errorMessage": null
}
```

`status` is one of:

- `valid` — handshake completed and `socket.authorized === true`.
- `invalid` — handshake completed but the certificate is not trusted
  (`socket.authorized === false`); `errorCode` comes from
  `socket.authorizationError.code`, e.g. `CERT_HAS_EXPIRED`,
  `ERR_TLS_CERT_ALTNAME_INVALID`, `DEPTH_ZERO_SELF_SIGNED_CERT`.
- `error` — handshake failed or no peer certificate was presented; `errorCode`
  comes from the socket error (`ENOTFOUND`, `ECONNREFUSED`, `ETIMEDOUT`, ...).

`subject` and `issuer` are OpenSSL-style `/KEY=value/...` strings (multi-valued
attributes are joined with `+`). Dates are ISO-8601, and any unavailable field
is `null`.

The handshake uses `rejectUnauthorized: false` only so expired/self-signed
certificates still finish; validity is decided exclusively by `socket.authorized`.
Sockets are destroyed once a result is ready, with a 10s timeout and a cap of 5
concurrent checks.

Errors are always JSON: `400` invalid input / blocked host, `401` missing or
wrong secret, `404` unknown route, `500` unexpected error.

## Security notes

- Only hostname/IP literals and port 443 are accepted.
- Literal loopback, private, link-local, CGNAT, unspecified and IPv4-mapped
  private addresses are rejected. Hostnames are resolved with `dns.lookup` first
  and rejected if **any** answer is private.
- Limitation: `tls.connect` resolves the hostname a second time, so a malicious
  DNS resolver could rebind to a private address between the pre-check and the
  connection (TOCTOU). Do not deploy this service where it can reach internal
  networks; the DNS check is best-effort defence in depth.
- The shared secret is compared with `crypto.timingSafeEqual`.

## Deploy on Render

The root `render.yaml` blueprint defines a free `node` web service with
`rootDir: services/cert-check`, `npm install && npm run build`, `npm start`, and
`healthCheckPath: /health`. `CERT_CHECK_SECRET` uses `sync: false`, so set it in
the Render dashboard at first deploy (use the same value as the Worker's
`CERT_CHECK_SECRET`). `NODE_VERSION` is pinned to `24`.

Free plan instances sleep after 15 minutes idle and take about a minute to
wake. The Worker allows 90 seconds for the first call. Keep-warm pings can call
`GET /health` without a secret.
