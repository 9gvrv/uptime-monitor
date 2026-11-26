import { beforeEach, describe, expect, test, vi } from "vitest";

// db is mocked BEFORE any import of the app — vi.mock is hoisted above imports.
// Every test is deterministic: no network, no real data, reproducible forever.
const db = {
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
};

vi.mock("../src/db/connection.js", () => ({
  getDb: vi.fn(),
  default: vi.fn(),
}));

// bcryptjs is mocked so password checks are instant and completely controlled.
// JWT signing stays REAL (hono/jwt is not mocked) so /me tests exercise the
// actual sign/verify round trip.
vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn(),
    compare: vi.fn(),
  },
}));

import bcrypt from "bcryptjs";
import create_app from "../src/app.js";
import { getConfig } from "../src/config.js";
import { getDb } from "../src/db/connection.js";
import { hashVerificationCode } from "../src/lib/emailVerification.js";
import { generateToken } from "../src/modules/auth/security.js";
import { TEST_ENV } from "./env.js";

const app = create_app();

const DB_USER_FOR = (email: string) => ({
  id: 1,
  email,
  passwordHash: "irrelevant-because-bcrypt-is-mocked",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
});

/** Mock `db.select().from().where().limit()` to resolve to `rows`. */
const mockSelect = (rows: unknown[]) => {
  vi.mocked(db.select).mockReturnValue({
    from: () => ({ where: () => ({ limit: () => Promise.resolve(rows) }) }),
  } as any);
};

/** Mock `db.insert().values().returning()` to resolve to `[row]`. */
const mockInsert = (row: unknown) => {
  vi.mocked(db.insert).mockReturnValue({
    values: () => ({ returning: () => Promise.resolve([row]) }),
  } as any);
};

/** Mock `db.insert().values().onConflictDoUpdate()` (one code per user). */
const mockInsertCode = () => {
  vi.mocked(db.insert).mockReturnValue({
    values: () => ({ onConflictDoUpdate: () => Promise.resolve([]) }),
  } as any);
};

/**
 * Mock `db.update().set().where()`; `returning()` is available for the
 * conditional consume update, plain thenables for attempts/user updates.
 */
const mockUpdate = (returningRows: unknown[] = []) => {
  vi.mocked(db.update).mockReturnValue({
    set: () => ({
      where: () => {
        const result: any = Promise.resolve(returningRows);
        result.returning = () => Promise.resolve(returningRows);
        return result;
      },
    }),
  } as any);
};

/** Mock the insert to reject with a Postgres unique_violation (SQLSTATE 23505). */
const mockInsertUniqueViolation = (message: string) => {
  const error = Object.assign(new Error(message), { code: "23505" });
  vi.mocked(db.insert).mockReturnValue({
    values: () => ({ returning: () => Promise.reject(error) }),
  } as any);
};

/** Decode a JWT's payload section without verifying (tests only read it). */
const decodeJwtPayload = (token: string) => {
  const [, payload] = token.split(".");
  const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
  return JSON.parse(json) as {
    sub: string;
    email: string;
    iat: number;
    exp: number;
  };
};

const request = (path: string, init?: RequestInit) =>
  app.request(path, init, TEST_ENV);

const signupRequest = (body: unknown) =>
  request("/api/v1/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const loginRequest = (body: unknown) =>
  request("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const meRequest = (token: string | null) =>
  request("/api/v1/auth/me", {
    method: "GET",
    headers: token === null ? {} : { Authorization: `Bearer ${token}` },
  });

const EMAIL = "test1@gmail.com";

beforeEach(() => {
  // Wipe call history AND implementations so no test sees stale state.
  vi.resetAllMocks();
  // The app asks the connection module for a client per request; hand it the
  // deterministic mock above.
  vi.mocked(getDb).mockReturnValue(db as any);
});

describe("POST /api/v1/auth/signup", () => {
  test("creates a user and returns a JWT for immediate verification (201)", async () => {
    mockSelect([]); // email not taken
    mockInsert(DB_USER_FOR(EMAIL));
    vi.mocked(bcrypt.hash).mockResolvedValue("hashed-password");

    const res = await signupRequest({
      email: EMAIL,
      password: "password123",
      confirmPassword: "password123",
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toEqual({
      success: true,
      statusCode: 201,
      message: "User created successfully",
      data: {
        email: EMAIL,
        emailVerified: false,
        token: expect.any(String),
      },
    });
    // The returned token is a real JWT for the new user, usable on /verify.
    expect(decodeJwtPayload(body.data.token).sub).toBe("1");
  });

  test("returns the formatted validation error (400)", async () => {
    const res = await signupRequest({
      email: EMAIL,
      password: "password123",
      confirmPassword: "password456", // mismatch
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      success: false,
      message: "Validation failed",
      errors: [{ field: "confirmPassword", message: "Passwords do not match" }],
      data: null,
    });
  });

  test("rejects an already-registered email (409)", async () => {
    mockSelect([DB_USER_FOR(EMAIL)]); // email EXISTS

    const res = await signupRequest({
      email: EMAIL,
      password: "password123",
      confirmPassword: "password123",
    });

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.message).toBe("Email is already registered");
  });

  test("maps a unique-violation race on insert to 409", async () => {
    // Two concurrent signups pass the select-check simultaneously; the loser
    // must be rejected by the insert's unique constraint, not a raw 500.
    mockSelect([]);
    mockInsertUniqueViolation(
      "duplicate key value violates unique constraint ix_users_email",
    );
    vi.mocked(bcrypt.hash).mockResolvedValue("hashed-password");

    const res = await signupRequest({
      email: EMAIL,
      password: "password123",
      confirmPassword: "password123",
    });

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.message).toBe("Email is already registered");
  });

  test("rejects a malformed JSON body (400, not 500)", async () => {
    const res = await request("/api/v1/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-json",
    });

    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe("Invalid or missing JSON Body");
  });
});

describe("POST /api/v1/auth/login", () => {
  test("logs in with valid credentials and returns a well-formed JWT (200)", async () => {
    mockSelect([DB_USER_FOR(EMAIL)]);
    vi.mocked(bcrypt.compare).mockResolvedValue(true);

    const res = await loginRequest({ email: EMAIL, password: "password123" });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.email).toBe(EMAIL);
    expect(body.data.emailVerified).toBe(false); // DB_USER_FOR has no verified timestamp
    expect(typeof body.data.token).toBe("string");

    const payload = decodeJwtPayload(body.data.token);
    expect(payload.sub).toBe("1"); // user id as `sub`
    expect(payload.email).toBe(EMAIL);
    expect(payload.exp - payload.iat).toBe(60 * 60 * 24); // exp in SECONDS, 24h TTL
  });

  test("reports already-verified accounts in the login response", async () => {
    mockSelect([
      {
        ...DB_USER_FOR(EMAIL),
        email_verified_at: new Date("2026-02-01T00:00:00Z"),
      },
    ]);
    vi.mocked(bcrypt.compare).mockResolvedValue(true);

    const res = await loginRequest({ email: EMAIL, password: "password123" });

    expect(res.status).toBe(200);
    expect((await res.json()).data.emailVerified).toBe(true);
  });

  test("returns a uniform 401 for an unknown email", async () => {
    mockSelect([]); // no user found

    const res = await loginRequest({ email: EMAIL, password: "password123" });

    expect(res.status).toBe(401);
    expect((await res.json()).message).toBe("Invalid email or password");
  });

  test("returns a uniform 401 for a wrong password (no user enumeration)", async () => {
    mockSelect([DB_USER_FOR(EMAIL)]); // user exists...
    vi.mocked(bcrypt.compare).mockResolvedValue(false); // ...but password wrong

    const res = await loginRequest({ email: EMAIL, password: "wrongpassword" });

    expect(res.status).toBe(401);
    const body = await res.json();
    // must be identical to the unknown-email error so attackers can't
    // distinguish which part failed
    expect(body.message).toBe("Invalid email or password");
  });

  test("rejects a malformed email in the request (400)", async () => {
    const res = await loginRequest({
      email: "not-an-email",
      password: "password123",
    });

    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe("Validation failed");
  });
});

describe("GET /api/v1/auth/me", () => {
  test("returns the authenticated user for a valid token (200)", async () => {
    const token = await generateToken(
      { id: 1, email: EMAIL },
      TEST_ENV.JWT_SECRET!,
    );
    mockSelect([DB_USER_FOR(EMAIL)]);

    const res = await meRequest(token);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({
      id: 1,
      email: EMAIL,
      emailVerified: false,
    });
  });

  test("accepts the round trip from a real login response", async () => {
    // full round trip: login (mocked db) -> token -> /me
    mockSelect([DB_USER_FOR(EMAIL)]);
    vi.mocked(bcrypt.compare).mockResolvedValue(true);

    const login = await loginRequest({ email: EMAIL, password: "password123" });
    const { token } = (await login.json()).data;

    const res = await meRequest(token);
    expect(res.status).toBe(200);
    expect((await res.json()).data.email).toBe(EMAIL);
  });

  test("rejects a request with no Authorization header (401)", async () => {
    const res = await meRequest(null);

    expect(res.status).toBe(401);
    expect((await res.json()).message).toContain("Bearer");
  });

  test("rejects a garbage token (401)", async () => {
    const res = await meRequest("not-a-real-token");

    expect(res.status).toBe(401);
    expect((await res.json()).message).toBe("Invalid or expired token");
  });

  test("returns 404 when the token is valid but the user was deleted", async () => {
    const token = await generateToken(
      { id: 42, email: EMAIL },
      TEST_ENV.JWT_SECRET!,
    );
    mockSelect([]); // row gone between issue time and verification

    const res = await meRequest(token);

    expect(res.status).toBe(404);
    expect((await res.json()).message).toBe("User not found");
  });
});

const authToken = () =>
  generateToken({ id: 1, email: EMAIL }, TEST_ENV.JWT_SECRET!);

const bearer = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

describe("POST /api/v1/auth/email/request-code", () => {
  const requestCode = (token: string | null) =>
    request("/api/v1/auth/email/request-code", {
      method: "POST",
      headers: token === null ? {} : bearer(token),
    });

  test("sends a code to an eligible user and returns the generic 202", async () => {
    mockSelect([DB_USER_FOR(EMAIL)]); // exists, not verified
    mockInsertCode();

    const res = await requestCode(await authToken());

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({
      success: true,
      statusCode: 202,
      message: "If the account is eligible, a code was sent",
      data: null,
    });
    expect(db.insert).toHaveBeenCalledOnce();
  });

  test("does not send again during the 60s cooldown", async () => {
    mockSelect([
      {
        id: 1,
        userId: 1,
        email: EMAIL,
        codeHash: "already-issued",
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        consumedAt: null,
        createdAt: new Date(),
      },
    ]);

    const res = await requestCode(await authToken());

    expect(res.status).toBe(202);
    expect(db.insert).not.toHaveBeenCalled();
  });

  test("keeps the same response for verified or missing users", async () => {
    mockSelect([
      {
        ...DB_USER_FOR(EMAIL),
        email_verified_at: new Date("2026-02-01T00:00:00Z"),
      },
    ]);

    const verified = await requestCode(await authToken());
    expect(verified.status).toBe(202);
    expect(db.insert).not.toHaveBeenCalled();

    mockSelect([]);
    const missing = await requestCode(await authToken());
    expect(missing.status).toBe(202);
    expect(db.insert).not.toHaveBeenCalled();
  });

  test("requires a JWT", async () => {
    const res = await requestCode(null);

    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/auth/email/verify", () => {
  const verifyRequest = (token: string, code: unknown) =>
    request("/api/v1/auth/email/verify", {
      method: "POST",
      headers: { ...bearer(token), "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });

  const codeRecord = async (code: string) => ({
    id: 7,
    userId: 1,
    email: EMAIL,
    // Stored form only: the handler must hash the submitted plain code itself.
    codeHash: await hashVerificationCode(code, 1, getConfig(TEST_ENV)),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    attempts: 0,
    consumedAt: null,
    createdAt: new Date(),
  });

  test("accepts the correct code and consumes it", async () => {
    mockSelect([await codeRecord("123456")]);
    mockUpdate([{ id: 7 }]); // conditional consume matched one row

    const res = await verifyRequest(await authToken(), "123456");

    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ emailVerified: true });
    expect(db.update).toHaveBeenCalledTimes(2); // conditional consume + user update
  });

  test("rejects a wrong code and increments attempts", async () => {
    mockSelect([await codeRecord("123456")]);
    mockUpdate();

    const res = await verifyRequest(await authToken(), "000000");

    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe("Invalid or expired code");
    expect(db.update).toHaveBeenCalledOnce();
  });

  test("rejects expired, consumed and exhausted codes generically", async () => {
    const record = await codeRecord("123456");

    for (const row of [
      { ...record, expiresAt: new Date(Date.now() - 1000) },
      { ...record, consumedAt: new Date() },
      { ...record, attempts: 5 },
    ]) {
      mockSelect([row]);
      const res = await verifyRequest(await authToken(), "123456");
      expect(res.status).toBe(400);
      expect((await res.json()).message).toBe("Invalid or expired code");
    }
    expect(db.update).not.toHaveBeenCalled();
  });

  test("rejects a malformed code before touching the database", async () => {
    const res = await verifyRequest(await authToken(), "12ab");

    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe("Validation failed");
    expect(db.select).not.toHaveBeenCalled();
  });
});

describe("verified-email enforcement", () => {
  test("blocks unverified users from monitors and groups (403)", async () => {
    const token = await authToken();
    mockSelect([{ emailVerifiedAt: null }]);

    const monitors = await request("/api/v1/monitors", {
      headers: bearer(token),
    });
    expect(monitors.status).toBe(403);
    expect((await monitors.json()).message).toBe("Email not verified");

    mockSelect([{ emailVerifiedAt: null }]);
    const groups = await request("/api/v1/groups", { headers: bearer(token) });
    expect(groups.status).toBe(403);
    expect((await groups.json()).message).toBe("Email not verified");
  });

  test("allows verified users through the middleware", async () => {
    mockSelect([{ emailVerifiedAt: new Date("2026-02-01T00:00:00Z") }]);

    // /:id uses the same select chain as the middleware mock, so a verified
    // user reaches the handler (which then finds this stub "monitor").
    const res = await request("/api/v1/monitors/1", {
      headers: bearer(await authToken()),
    });

    expect(res.status).toBe(200);
  });
});
