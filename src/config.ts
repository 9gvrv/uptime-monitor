import { z } from "zod";

/**
 * Environment bindings as provided by Cloudflare Workers (`c.env`). Every
 * value is a string because Workers vars/secrets are always strings; bindings
 * such as the rate limiter are runtime objects.
 */
export type Bindings = {
  APP_NAME?: string;
  APP_VERSION?: string;
  DATABASE_URL?: string;
  JWT_SECRET?: string;
  // Outbound email. Both OTP and future incident emails go through sendEmail(),
  // which talks to the Gmail API using an OAuth2 refresh token.
  GMAIL_CLIENT_ID?: string;
  GMAIL_CLIENT_SECRET?: string;
  GMAIL_REFRESH_TOKEN?: string;
  EMAIL_FROM?: string;
  EMAIL_TRANSPORT?: string;
  // Optional HMAC key for verification codes; derived from JWT_SECRET if unset.
  OTP_SECRET?: string;
  NODE_ENV?: string;
  LOG_LEVEL?: string;
  // Optional tag for scheduled checks. ScheduledController has no `colo`,
  // so set this var if you want cron-created health checks to carry a region.
  REGION?: string;
  // How many complete UTC days of raw health checks to keep. Strings because
  // Workers vars are strings; coerced, bounded and defaulted in configSchema.
  HEALTH_CHECK_RETENTION_DAYS?: string;
  // Stateless TLS certificate checker (separate Node service on Render).
  // Both must be set for the certificate cron to do any work.
  CERT_CHECK_URL?: string;
  CERT_CHECK_SECRET?: string;
  DEV_RATE_LIMITER: RateLimit;
  AUTH_RATE_LIMITER: RateLimit;
  OTP_SEND_RATE_LIMITER: RateLimit;
  OTP_VERIFY_RATE_LIMITER: RateLimit;
};

const configSchema = z
  .object({
    app_name: z.string().min(1),
    app_version: z.string().min(1),
    database_url: z.string().min(1),
    node_env: z
      .enum(["development", "test", "production"])
      .default("development"),
    log_level: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    jwt_secret: z.string().min(1),
    // Gmail credentials are required when the selected transport is gmail; the
    // OTP key falls back to a domain-separated derivation of jwt_secret.
    gmail_client_id: z.string().min(1).optional(),
    gmail_client_secret: z.string().min(1).optional(),
    gmail_refresh_token: z.string().min(1).optional(),
    email_from: z.string().min(1).optional(),
    email_transport: z.enum(["log", "gmail"]),
    otp_secret: z.string().min(1).optional(),
    // Whole days only: a minimum of 7 keeps enough raw history for meaningful
    // daily rollups, and 365 bounds the retention scan on the free tier.
    health_check_retention_days: z.coerce
      .number()
      .int()
      .min(7)
      .max(365)
      .default(30),
    // Optional so local development and tests work without the external service.
    // The certificate cron logs a warning and skips when either is missing.
    cert_check_url: z.string().url().optional(),
    cert_check_secret: z.string().min(1).optional(),
  })
  .superRefine((config, context) => {
    if (
      config.node_env === "production" &&
      config.email_transport !== "gmail"
    ) {
      context.addIssue({
        code: "custom",
        path: ["email_transport"],
        message: "EMAIL_TRANSPORT must be gmail in production",
      });
    }

    if (
      config.node_env === "production" ||
      config.email_transport === "gmail"
    ) {
      const requiredGmailValues = [
        ["gmail_client_id", config.gmail_client_id],
        ["gmail_client_secret", config.gmail_client_secret],
        ["gmail_refresh_token", config.gmail_refresh_token],
        ["email_from", config.email_from],
      ] as const;
      for (const [field, value] of requiredGmailValues) {
        if (!value) {
          context.addIssue({
            code: "custom",
            path: [field],
            message: `${field} is required for Gmail transport`,
          });
        }
      }
    }
  });

export type Config = z.infer<typeof configSchema>;

/**
 * Validates raw bindings into a typed config object.
 *
 * This never calls `process.exit`: inside Workerd a process exit would kill
 * the isolate on every request. The worker surfaces a 500 through the app's
 * error handler instead.
 */
export function parseConfig(env: Bindings): Config {
  const parsed = configSchema.safeParse({
    app_name: env.APP_NAME,
    app_version: env.APP_VERSION,
    database_url: env.DATABASE_URL,
    node_env: env.NODE_ENV,
    log_level: env.LOG_LEVEL,
    jwt_secret: env.JWT_SECRET,
    gmail_client_id: env.GMAIL_CLIENT_ID,
    gmail_client_secret: env.GMAIL_CLIENT_SECRET,
    gmail_refresh_token: env.GMAIL_REFRESH_TOKEN,
    email_from: env.EMAIL_FROM,
    email_transport:
      env.EMAIL_TRANSPORT ?? (env.NODE_ENV === "production" ? "gmail" : "log"),
    otp_secret: env.OTP_SECRET,
    health_check_retention_days: env.HEALTH_CHECK_RETENTION_DAYS,
    cert_check_url: env.CERT_CHECK_URL,
    cert_check_secret: env.CERT_CHECK_SECRET,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(parsed.error)}`,
    );
  }

  return parsed.data;
}

// Parsing on every request would be wasteful. The binding object has a stable
// identity for the lifetime of a Worker isolate, so caching by reference keeps
// this to a single parse per isolate.
const cache = new WeakMap<object, Config>();

export function getConfig(env: Bindings): Config {
  const cached = cache.get(env);
  if (cached) return cached;

  const config = parseConfig(env);
  cache.set(env, config);
  return config;
}

export default getConfig;
