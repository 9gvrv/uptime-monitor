import { and, eq, isNull, sql } from "drizzle-orm";
import type { Config } from "../config.js";
import type { Database } from "../db/connection.js";
import { withRetry } from "../db/dbUtils.js";
import { email_verification_code, users } from "../modules/users/schema.js";
import { ApiError } from "./apiError.js";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

/** Separate OTP keys from JWTs even when both derive from JWT_SECRET. */
function otpKey(config: Config): string {
  return config.otp_secret ?? `email-verification-code:${config.jwt_secret}`;
}

/**
 * Six uniformly distributed digits via Web Crypto (works in Workerd).
 * Rejection sampling avoids the modulo bias of a plain `% 1_000_000`.
 */
export function generateVerificationCode(): string {
  const buffer = new Uint32Array(1);
  const unbiasedMax = Math.floor(0x100000000 / 1_000_000) * 1_000_000;
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= unbiasedMax);
  return String(value % 1_000_000).padStart(6, "0");
}

/** HMAC-SHA256(code + userId); only the hex digest is ever persisted. */
export async function hashVerificationCode(
  code: string,
  userId: number,
  config: Config,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(otpKey(config)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${userId}:${code}`),
  );
  return Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Compare fixed-length hex digests without short-circuiting on a mismatch. */
function digestsEqual(expected: string, actual: string): boolean {
  if (expected.length !== actual.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return difference === 0;
}

function invalidCode(): ApiError {
  // Deliberately identical for missing, expired, consumed and wrong codes.
  return new ApiError({ statusCode: 400, message: "Invalid or expired code" });
}

/**
 * Creates (or replaces) the user's single code row. The unique index on
 * user_id means a resend overwrites the previous row: its hash changes, so an
 * older code can never verify, and attempts/cooldown start fresh.
 *
 * Returns null when a still-live code was issued in the last 60 seconds.
 */
export async function issueVerificationCode(
  db: Database,
  config: Config,
  user: { id: number; email: string },
): Promise<{ code: string; expiresAt: Date } | null> {
  const [existing] = await withRetry(() =>
    db
      .select()
      .from(email_verification_code)
      .where(eq(email_verification_code.userId, user.id))
      .limit(1),
  );

  const now = new Date();
  if (
    existing &&
    existing.consumedAt === null &&
    existing.createdAt.getTime() + RESEND_COOLDOWN_MS > now.getTime()
  ) {
    return null;
  }

  const code = generateVerificationCode();
  const codeHash = await hashVerificationCode(code, user.id, config);
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS);

  await withRetry(() =>
    db
      .insert(email_verification_code)
      .values({
        userId: user.id,
        email: user.email,
        codeHash,
        expiresAt,
        attempts: 0,
        consumedAt: null,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: email_verification_code.userId,
        set: {
          email: user.email,
          codeHash,
          expiresAt,
          attempts: 0,
          consumedAt: null,
          createdAt: now,
        },
      }),
  );

  return { code, expiresAt };
}

/**
 * Verifies a submitted code, consumes it, and marks the email as verified.
 * Wrong submissions increment `attempts` (max five); every failure path uses
 * the same generic error so nothing about the code or user is leaked.
 */
export async function verifyVerificationCode(
  db: Database,
  config: Config,
  userId: number,
  code: string,
): Promise<void> {
  const [record] = await withRetry(() =>
    db
      .select()
      .from(email_verification_code)
      .where(eq(email_verification_code.userId, userId))
      .limit(1),
  );

  if (
    !record ||
    record.consumedAt !== null ||
    record.expiresAt.getTime() <= Date.now() ||
    record.attempts >= MAX_CODE_ATTEMPTS
  ) {
    throw invalidCode();
  }

  const expectedHash = await hashVerificationCode(code, userId, config);
  if (!digestsEqual(expectedHash, record.codeHash)) {
    await withRetry(() =>
      db
        .update(email_verification_code)
        .set({ attempts: sql`${email_verification_code.attempts} + 1` })
        .where(eq(email_verification_code.id, record.id)),
    );
    throw invalidCode();
  }

  // The conditional consume makes concurrent verifies with the same code a
  // single-use operation: only the update that actually consumes it proceeds.
  const [consumed] = await withRetry(() =>
    db
      .update(email_verification_code)
      .set({ consumedAt: new Date() })
      .where(
        and(
          eq(email_verification_code.id, record.id),
          isNull(email_verification_code.consumedAt),
        ),
      )
      .returning({ id: email_verification_code.id }),
  );
  if (!consumed) throw invalidCode();

  // Verification applies to the address the code was actually sent to.
  await withRetry(() =>
    db
      .update(users)
      .set({ email: record.email, email_verified_at: new Date() })
      .where(eq(users.id, userId)),
  );
}
