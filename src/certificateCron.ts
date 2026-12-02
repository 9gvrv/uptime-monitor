import { and, eq, ilike, lte, type SQL, sql } from "drizzle-orm";
import { type Bindings, getConfig } from "./config.js";
import { type Database, getDb } from "./db/connection.js";
import { withRetry } from "./db/dbUtils.js";
import { logger } from "./lib/logger.js";
import { certificateChecks } from "./modules/certificates/schema.js";
import {
  type CertificateCheckResult,
  certificateCheckResultSchema,
} from "./modules/certificates/validationSchema.js";
import { monitors } from "./modules/monitors/schema.js";

/** Matches the hourly entry in wrangler.jsonc so the two crons can be dispatched. */
export const CERTIFICATE_CHECK_CRON = "7 * * * *";

/** Bound like the health-check batch to stay within the Free plan's subrequest budget. */
const BATCH_SIZE = 10;

/** Short lease so overlapping ticks cannot claim the same monitor. */
const CLAIM_LEASE = sql`now() + interval '2 minutes'`;

/** Certificates change slowly; once a day is plenty. */
const NEXT_CHECK = sql`now() + interval '1 day'`;

/** A cold Render Free instance can take about a minute to spin up. */
const RETRY_AFTER_FAILURE = sql`now() + interval '15 minutes'`;
const REQUEST_TIMEOUT_MS = 90_000;

interface CertServiceConfig {
  baseUrl: string;
  secret: string;
}

function getCertServiceConfig(env: Bindings): CertServiceConfig | null {
  const config = getConfig(env);
  if (!config.cert_check_url || !config.cert_check_secret) return null;
  return {
    baseUrl: config.cert_check_url.replace(/\/+$/, ""),
    secret: config.cert_check_secret,
  };
}

function hostFromUrl(url: string): string | null {
  try {
    const hostname = new URL(url).hostname;
    // URL keeps IPv6 literals in brackets; the checker expects a bare address.
    return hostname.startsWith("[") ? hostname.slice(1, -1) : hostname;
  } catch {
    return null;
  }
}

async function fetchCertificate(
  host: string,
  { baseUrl, secret }: CertServiceConfig,
): Promise<CertificateCheckResult> {
  const response = await fetch(`${baseUrl}/check`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-cert-check-secret": secret,
    },
    body: JSON.stringify({ host }),
    // Render Free spins down after 15 minutes idle and takes ~1 minute to wake.
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Certificate service returned ${response.status}`);
  }

  const parsed = certificateCheckResultSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error(
      `Invalid certificate service response: ${parsed.error.message}`,
    );
  }
  return parsed.data;
}

function toStoredFields(result: CertificateCheckResult) {
  return {
    status: result.status,
    subject: result.subject,
    issuer: result.issuer,
    serialNumber: result.serialNumber,
    fingerprintSha256: result.fingerprintSha256,
    validFrom: result.validFrom ? new Date(result.validFrom) : null,
    validTo: result.validTo ? new Date(result.validTo) : null,
    protocol: result.protocol,
    errorCode: result.errorCode,
    errorMessage: result.errorMessage,
  };
}

async function reschedule(
  db: Database,
  monitorId: number,
  when: SQL,
): Promise<void> {
  try {
    await withRetry(() =>
      db
        .update(monitors)
        .set({ nextCertificateCheckAt: when })
        .where(eq(monitors.id, monitorId)),
    );
  } catch (error) {
    // Never let a scheduling hiccup stop the rest of the batch.
    logger.error({ monitorId, error }, "Certificate check reschedule failed");
  }
}

/**
 * Hourly cron entry point: load the active, opted-in HTTPS monitors that are
 * due, then ask the external service for their latest certificate snapshot.
 * A failed *service call* is retried later without writing a row; a failed
 * *TLS verification* is a real result and is stored with status `invalid`.
 */
export async function runScheduledCertificateChecks(
  env: Bindings,
): Promise<void> {
  const config = getCertServiceConfig(env);
  if (!config) {
    logger.warn(
      "Certificate checks skipped: CERT_CHECK_URL and CERT_CHECK_SECRET must both be set",
    );
    return;
  }

  const db = getDb(getConfig(env).database_url);

  const dueMonitors = await withRetry(() =>
    db
      .select()
      .from(monitors)
      .where(
        and(
          eq(monitors.isActive, true),
          eq(monitors.certificateCheckEnabled, true),
          lte(monitors.nextCertificateCheckAt, sql`now()`),
          ilike(monitors.url, "https://%"),
        ),
      )
      .orderBy(monitors.nextCertificateCheckAt)
      .limit(BATCH_SIZE),
  );

  for (const monitor of dueMonitors) {
    try {
      // Conditional update = atomic claim, with the same predicate as the
      // SELECT so a monitor disabled since the query is not checked.
      const [claimed] = await withRetry(() =>
        db
          .update(monitors)
          .set({ nextCertificateCheckAt: CLAIM_LEASE })
          .where(
            and(
              eq(monitors.id, monitor.id),
              eq(monitors.isActive, true),
              eq(monitors.certificateCheckEnabled, true),
              lte(monitors.nextCertificateCheckAt, sql`now()`),
              ilike(monitors.url, "https://%"),
            ),
          )
          .returning({ id: monitors.id }),
      );

      // Another tick already advanced this monitor.
      if (!claimed) continue;

      const host = hostFromUrl(monitor.url);
      if (!host) {
        await reschedule(db, monitor.id, NEXT_CHECK);
        continue;
      }

      const result = await fetchCertificate(host, config);
      const fields = toStoredFields(result);

      await withRetry(() =>
        db
          .insert(certificateChecks)
          .values({ monitorId: monitor.id, ...fields })
          .onConflictDoUpdate({
            target: certificateChecks.monitorId,
            set: { ...fields, checkedAt: sql`now()` },
          }),
      );

      await reschedule(db, monitor.id, NEXT_CHECK);
      logger.info(
        { monitorId: monitor.id, status: result.status },
        "Certificate check completed",
      );
    } catch (error) {
      logger.error(
        { monitorId: monitor.id, error },
        "Certificate check failed",
      );
      // Service down or cold — try again soon instead of poisoning the
      // snapshot with a transport-level error.
      await reschedule(db, monitor.id, RETRY_AFTER_FAILURE);
    }
  }
}
