import { eq } from "drizzle-orm";
import type { MiddlewareHandler } from "hono";
import { getConfig } from "../config.js";
import { getDb } from "../db/connection.js";
import { withRetry } from "../db/dbUtils.js";
import { ApiError } from "../lib/apiError.js";
import { users } from "../modules/users/schema.js";
import type { AppEnv } from "./auth.js";

/**
 * Gates service routes on a verified email. Must run after `requireAuth`,
 * which supplies `c.get("user")`. Existing accounts are backfilled by the
 * schema migration, so only newly created (or unverified) users are blocked.
 */
export const requireVerifiedEmail: MiddlewareHandler<AppEnv> = async (
  c,
  next,
) => {
  const db = getDb(getConfig(c.env).database_url);
  const [user] = await withRetry(() =>
    db
      .select({ emailVerifiedAt: users.email_verified_at })
      .from(users)
      .where(eq(users.id, c.get("user").id))
      .limit(1),
  );

  if (!user) {
    throw new ApiError({ statusCode: 404, message: "User not found" });
  }

  if (!user.emailVerifiedAt) {
    throw new ApiError({ statusCode: 403, message: "Email not verified" });
  }

  await next();
};
