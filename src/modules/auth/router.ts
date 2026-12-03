import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { getConfig } from "../../config.js";
import { getDb } from "../../db/connection.js";
import { isUniqueViolation, withRetry } from "../../db/dbUtils.js";
import { ApiError } from "../../lib/apiError.js";
import { ApiResponse } from "../../lib/apiResponse.js";
import { sendEmail } from "../../lib/email.js";
import {
  issueVerificationCode,
  verifyVerificationCode,
} from "../../lib/emailVerification.js";
import { logger } from "../../lib/logger.js";
import { readJson } from "../../lib/readJson.js";
import { type AppEnv, requireAuth } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { users } from "../users/schema.js";
import {
  loginReturnSchema,
  loginSchema,
  signupReturnSchema,
  signupSchema,
  verifyCodeSchema,
} from "./schema.js";
import { comparePassword, generateToken, hashPassword } from "./security.js";

const router = new Hono<AppEnv>();

// Deliberately vague: the endpoint must not reveal whether the account exists
// or is already verified.
const GENERIC_CODE_RESPONSE = "If the account is eligible, a code was sent";

router.post("/signup", async (c) => {
  const db = getDb(getConfig(c.env).database_url);

  // readJson itself throws a 400 ApiError on a malformed body.
  const body = await readJson(c);

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError({
      statusCode: 400,
      message: "Validation failed",
      errors: [parsed.error], // the ZodError, NOT the safeParse result
    });
  }

  const { email, password } = parsed.data;

  // Wrapped + retried: a transient Neon/network failure must not become a raw
  // non-ApiError (which onError would render as a generic 500).
  const [existingUser] = await withRetry(() =>
    db.select().from(users).where(eq(users.email, email)).limit(1),
  );

  if (existingUser) {
    throw new ApiError({
      statusCode: 409,
      message: "Email is already registered",
    });
  }

  const hashedPassword = await hashPassword(password);

  try {
    const [user] = await withRetry(() =>
      db
        .insert(users)
        .values({
          email,
          passwordHash: hashedPassword,
        })
        .returning(),
    );

    // New accounts start unverified; a JWT is returned so the client can call
    // the verification endpoints immediately without a second login.
    const token = await generateToken(user, getConfig(c.env).jwt_secret);

    // The select above catches the normal case; this unique-violation check
    // covers the race where two concurrent signups pass the select at once.
    // Matched via SQLSTATE 23505 through the cause chain, not message text.
    const result = signupReturnSchema.safeParse({
      email: user.email,
      token,
      emailVerified: Boolean(user.email_verified_at),
    });
    if (!result.success) {
      logger.error(
        { issues: result.error.issues },
        "signup return schema mismatch",
      );
      throw new ApiError({
        statusCode: 500,
        message: "Signup response schema mismatch",
      });
    }

    return c.json(
      new ApiResponse({
        statusCode: 201,
        message: "User created successfully",
        data: result.data,
      }),
      201,
    );
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError({
        statusCode: 409,
        message: "Email is already registered",
      });
    }
    // Anything unexpected still gets logged by app.onError, but with the real
    // stack instead of being silently swallowed.
    throw error;
  }
});

router.post("/login", async (c) => {
  const db = getDb(getConfig(c.env).database_url);

  const body = await readJson(c);

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError({
      statusCode: 400,
      message: "Validation failed",
      errors: [parsed.error],
    });
  }

  const data = parsed.data;

  const [user] = await withRetry(() =>
    db.select().from(users).where(eq(users.email, data.email)).limit(1),
  );

  // Uniform 401 for "no such user" and "wrong password" so the endpoint
  // doesn't reveal which emails exist (previously leaked via a 404).
  if (!user) {
    throw new ApiError({
      statusCode: 401,
      message: "Invalid email or password",
    });
  }

  const isPasswordValid = await comparePassword(
    data.password,
    user.passwordHash,
  );

  if (!isPasswordValid) {
    throw new ApiError({
      statusCode: 401,
      message: "Invalid email or password",
    });
  }

  const token = await generateToken(user, getConfig(c.env).jwt_secret);

  // Strip the rest of the row (passwordHash, timestamps) explicitly instead
  // of spreading the user. The flag tells the client whether to prompt for
  // verification; unverified users can still log in.
  const result = loginReturnSchema.safeParse({
    email: user.email,
    token,
    emailVerified: Boolean(user.email_verified_at),
  });
  if (!result.success) {
    // Should be impossible while the schema matches the code — surface it
    // loudly instead of failing silently with a generic 500.
    logger.error(
      { issues: result.error.issues },
      "login return schema mismatch",
    );
    throw new ApiError({
      statusCode: 500,
      message: "Login response schema mismatch",
    });
  }

  return c.json(
    new ApiResponse({
      statusCode: 200,
      message: "Login successful",
      data: result.data,
    }),
    200,
  );
});

/** GET /api/v1/auth/me — returns the currently authenticated user. */
router.get("/me", requireAuth, async (c) => {
  const db = getDb(getConfig(c.env).database_url);
  const { id } = c.get("user");

  const [user] = await withRetry(() =>
    db
      .select({
        id: users.id,
        email: users.email,
        createdAt: users.createdAt,
        emailVerifiedAt: users.email_verified_at,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1),
  );

  // The token is valid but the row is gone (deleted after issuing).
  if (!user) {
    throw new ApiError({
      statusCode: 404,
      message: "User not found",
    });
  }

  return c.json(
    new ApiResponse({
      statusCode: 200,
      message: "Authenticated user",
      data: { ...user, emailVerified: Boolean(user.emailVerifiedAt) },
    }),
    200,
  );
});

/** POST /api/v1/auth/email/request-code — email a fresh six-digit code. */
router.post(
  "/email/request-code",
  requireAuth,
  rateLimit(
    "OTP_SEND_RATE_LIMITER",
    (c) => `otp:send:user:${c.get("user").id}`,
  ),
  async (c) => {
    const config = getConfig(c.env);
    const db = getDb(config.database_url);

    // Load the current address from the DB, not the JWT, so the snapshot on
    // the code row reflects the address we actually send to.
    const [user] = await withRetry(() =>
      db
        .select()
        .from(users)
        .where(eq(users.id, c.get("user").id))
        .limit(1),
    );

    // One generic 202 for unknown/already-verified users and cooldown hits.
    const accepted = () =>
      c.json(
        new ApiResponse({
          statusCode: 202,
          message: GENERIC_CODE_RESPONSE,
          data: null,
        }),
        202,
      );

    if (!user || user.email_verified_at) return accepted();

    const issued = await issueVerificationCode(db, config, {
      id: user.id,
      email: user.email,
    });
    if (!issued) return accepted();

    await sendEmail(
      c.env,
      {
        to: user.email,
        subject: "Your uptime-monitor verification code",
        text: `Your verification code is ${issued.code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      },
      { developmentCode: issued.code },
    );

    return accepted();
  },
);

/** POST /api/v1/auth/email/verify — consume a code and verify the user. */
router.post(
  "/email/verify",
  requireAuth,
  rateLimit(
    "OTP_VERIFY_RATE_LIMITER",
    (c) => `otp:verify:user:${c.get("user").id}`,
  ),
  async (c) => {
    const body = await readJson(c);
    const parsed = verifyCodeSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError({
        statusCode: 400,
        message: "Validation failed",
        errors: [parsed.error],
      });
    }

    const config = getConfig(c.env);
    await verifyVerificationCode(
      getDb(config.database_url),
      config,
      c.get("user").id,
      parsed.data.code,
    );

    return c.json(
      new ApiResponse({
        statusCode: 200,
        message: "Email verified",
        data: { emailVerified: true },
      }),
      200,
    );
  },
);

export default router;
