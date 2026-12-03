# API Reference

This document covers the HTTP routes currently registered by the uptime-monitor Worker and its separately deployed certificate-check service.

## Base URLs

- **Worker API:** `http://localhost:8787` when running locally; in production, use the deployed Cloudflare Worker URL.
- **Certificate-check service:** its own service URL (for example, the Render URL configured as `CERT_CHECK_URL`). Its routes are not mounted under the Worker URL.

The Worker API is prefixed with `/api/v1` except for the app root and health check. Replace `:id` in a route with the numeric resource ID.

## Authentication and responses

For routes marked **Bearer + verified email**, send `Authorization: Bearer <token>` and make sure the account's email is verified. Signup and login return a token. Routes marked **Bearer** require a valid token but do not require verified email. Each user's monitor and group routes only access resources belonging to that user.

Most Worker API responses use this success shape:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "...",
  "data": {}
}
```

Worker API errors use `{ "success": false, "message": "...", "errors": [], "data": null }`. The app root, health check, API greeting, and certificate-check service have their own response shapes as noted below.

## Worker routes

### General

| Method | Route      | Access | Description                                                                                                                                                      |
| ------ | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`        | Public | Returns the configured app name and version in `message.app` and `message.version`.                                                                              |
| `GET`  | `/health`  | Public | Checks database connectivity with `SELECT 1`. Returns `{ "message": "OK" }` on success or `{ "message": "DB error" }` with HTTP 500 if the database check fails. |
| `GET`  | `/api/v1/` | Public | API greeting endpoint; returns `{ "message": "Hello" }`.                                                                                                         |

### Authentication and email verification

All request bodies below are JSON.

| Method | Route                             | Access | Description                                                                                                                                                                                    |
| ------ | --------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/v1/auth/signup`             | Public | Creates an account. Body: `{ "email": "person@example.com", "password": "...", "confirmPassword": "..." }`. Returns an auth token and `emailVerified` state.                                   |
| `POST` | `/api/v1/auth/login`              | Public | Authenticates an account. Body: `{ "email": "person@example.com", "password": "..." }`. Returns an auth token and `emailVerified` state.                                                       |
| `GET`  | `/api/v1/auth/me`                 | Bearer | Returns the authenticated user's profile and email-verification state.                                                                                                                         |
| `POST` | `/api/v1/auth/email/request-code` | Bearer | Requests a six-digit email verification code. The code expires after 10 minutes; resend requests are subject to a 60-second cooldown and rate limiting. The response is intentionally generic. |
| `POST` | `/api/v1/auth/email/verify`       | Bearer | Verifies the authenticated user's email. Body: `{ "code": "123456" }`. A code is single-use and allows up to five attempts.                                                                    |

### Monitors

All routes in this section require **Bearer + verified email**, except `POST /api/v1/monitors/check/try`, which is public and rate-limited. Monitor creation accepts `name` (1–100 characters) and an HTTP(S) `url`; optional `intervalSeconds` must be 30–86,400 and `timeoutMs` must be 100–60,000. Defaults are 300 seconds and 5,000 ms respectively.

| Method   | Route                              | Access                  | Description                                                                                                                                                                     |
| -------- | ---------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/v1/monitors`                 | Bearer + verified email | Lists the authenticated user's monitors. Supports `page` and `limit` pagination.                                                                                                |
| `POST`   | `/api/v1/monitors`                 | Bearer + verified email | Creates a monitor from the fields described above. A user cannot register the same URL more than once.                                                                          |
| `GET`    | `/api/v1/monitors/:id`             | Bearer + verified email | Returns one monitor owned by the authenticated user.                                                                                                                            |
| `PUT`    | `/api/v1/monitors/:id`             | Bearer + verified email | Updates any supplied monitor fields: `name`, `url`, `intervalSeconds`, `timeoutMs`, `isActive`, or `certificateCheckEnabled`. At least one recognized field should be supplied. |
| `DELETE` | `/api/v1/monitors/:id`             | Bearer + verified email | Deletes a monitor owned by the authenticated user.                                                                                                                              |
| `PUT`    | `/api/v1/monitors/:id/group`       | Bearer + verified email | Assigns a monitor to a group or removes it from its group. Body: `{ "groupId": 123 }`; use `{ "groupId": null }` to remove it. The group must belong to the same user.          |
| `POST`   | `/api/v1/monitors/check/try`       | Public, rate-limited    | Performs a one-off check without creating or saving a monitor. Body: `{ "url": "https://example.com" }`.                                                                        |
| `POST`   | `/api/v1/monitors/:id/check`       | Bearer + verified email | Runs and records an immediate check for the owned monitor, then advances its next scheduled check.                                                                              |
| `GET`    | `/api/v1/monitors/:id/check`       | Bearer + verified email | Lists the monitor's check history, newest first. Supports pagination and optional `status` (`up`, `down`, or `degraded`), `from`, and `to` date filters.                        |
| `GET`    | `/api/v1/monitors/:id/summary`     | Bearer + verified email | Returns the latest check status, average timing metrics over the last 24 hours, and the 24-hour uptime percentage (`null` when there are no checks).                            |
| `GET`    | `/api/v1/monitors/:id/certificate` | Bearer + verified email | Returns the latest TLS certificate-check snapshot, including `daysRemaining` and `expiringSoon`. Returns `data: null` if no certificate check has run yet.                      |

### Groups

All group routes require **Bearer + verified email**. Group names are required and limited to 255 characters; descriptions are optional and limited to 255 characters.

| Method   | Route                         | Access                  | Description                                                                               |
| -------- | ----------------------------- | ----------------------- | ----------------------------------------------------------------------------------------- |
| `GET`    | `/api/v1/groups`              | Bearer + verified email | Lists the authenticated user's groups. Supports `page` and `limit` pagination.            |
| `POST`   | `/api/v1/groups`              | Bearer + verified email | Creates a group. Body: `{ "name": "Production", "description": "Optional description" }`. |
| `GET`    | `/api/v1/groups/:id`          | Bearer + verified email | Returns one group owned by the authenticated user.                                        |
| `PUT`    | `/api/v1/groups/:id`          | Bearer + verified email | Updates the supplied `name` and/or `description` fields for the group.                    |
| `DELETE` | `/api/v1/groups/:id`          | Bearer + verified email | Deletes a group owned by the authenticated user.                                          |
| `GET`    | `/api/v1/groups/:id/monitors` | Bearer + verified email | Lists the monitors in the specified group. Supports `page` and `limit` pagination.        |

### Pagination and history filters

Paginated routes accept `page` (default `1`) and `limit` (default `10`, maximum `100`); both must be positive integers. The monitor history route also accepts:

- `status`: `up`, `down`, or `degraded`.
- `from` and `to`: date/time values parseable by JavaScript as valid dates. If both are supplied, `from` must not be later than `to`.

Example: `/api/v1/monitors/42/check?page=1&limit=20&status=down&from=2026-01-01T00:00:00Z`

## Certificate-check service routes

These routes are served by the standalone certificate-check service, not the Worker. The service requires `CERT_CHECK_SECRET` to start.

| Method | Route     | Access                       | Description                                                                                                                                                                                                                                                                                         |
| ------ | --------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/health` | Public                       | Service health probe. Returns `{ "status": "ok" }`.                                                                                                                                                                                                                                                 |
| `POST` | `/check`  | `x-cert-check-secret` header | Performs a TLS certificate check. Send `x-cert-check-secret: <CERT_CHECK_SECRET>` and JSON body `{ "host": "example.com", "port": 443 }`; `port` defaults to 443 and no other port is allowed. `host` must be a bare public hostname or IP address (not a URL, and not a private/reserved address). |

A successful `/check` response includes `status` (`valid`, `invalid`, or `error`), certificate subject and issuer, serial number, SHA-256 fingerprint, validity dates, TLS protocol, and any `errorCode`/`errorMessage`. Invalid input or a blocked host returns HTTP 400; a missing or incorrect secret returns HTTP 401. Unexpected errors return HTTP 500.
