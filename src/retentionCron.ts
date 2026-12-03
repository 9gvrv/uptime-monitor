import { sql } from "drizzle-orm";
import { type Bindings, getConfig } from "./config.js";
import { getDb } from "./db/connection.js";
import { withRetry } from "./db/dbUtils.js";
import { logger } from "./lib/logger.js";

/** Daily at 03:23 UTC; matches the third entry in wrangler.jsonc triggers.crons. */
export const RETENTION_CRON = "23 3 * * *";

/** Bound each DELETE so a long backlog cannot blow the Worker/Neon limits. */
const DELETE_BATCH_SIZE = 5000;

/** Fixed work budget per invocation; anything left is handled tomorrow. */
const MAX_DELETE_BATCHES = 10;

/** Midnight UTC of the day containing `date`. */
export function utcDayStart(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/**
 * Midnight UTC `retentionDays` days ago — the first day still kept.
 *
 * This is the JS equivalent of
 * `date_trunc('day', now() AT TIME ZONE 'UTC') - (N * interval '1 day')`:
 * deleting strictly before it removes only whole UTC days, so no daily stats
 * row is ever built from a partial day. Subtracting via `setUTCDate` also
 * handles month/year boundaries and DST correctly.
 */
export function retentionCutoff(now: Date, retentionDays: number): Date {
  const cutoff = utcDayStart(now);
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays);
  return cutoff;
}

/**
 * Upsert one row per (monitor, complete UTC day) found in the raw table.
 *
 * `ON CONFLICT DO UPDATE` recomputes counters from all surviving raw rows,
 * which makes reruns idempotent and folds in late-arriving checks for the
 * boundary day. Complete days older than the cutoff are aggregated too: they
 * are about to be deleted and must be rolled up first.
 */
function rollupSql(todayStartIso: string) {
  return sql`
    INSERT INTO monitor_daily_stats (
      monitor_id, day, total_checks, up_checks, down_checks,
      degraded_checks, avg_ttfb_ms, avg_total_ms, created_at, updated_at
    )
    SELECT
      monitor_id,
      (checked_at AT TIME ZONE 'UTC')::date,
      count(*)::integer,
      count(*) FILTER (WHERE status = 'up')::integer,
      count(*) FILTER (WHERE status = 'down')::integer,
      count(*) FILTER (WHERE status = 'degraded')::integer,
      avg(ttfb_ms)::double precision,
      avg(total_ms)::double precision,
      now(),
      now()
    FROM health_checks
    WHERE checked_at < ${todayStartIso}::timestamptz
    GROUP BY 1, 2
    ON CONFLICT (monitor_id, day) DO UPDATE SET
      total_checks = excluded.total_checks,
      up_checks = excluded.up_checks,
      down_checks = excluded.down_checks,
      degraded_checks = excluded.degraded_checks,
      avg_ttfb_ms = excluded.avg_ttfb_ms,
      avg_total_ms = excluded.avg_total_ms,
      updated_at = now()
  `;
}

/** Deletes the oldest expired rows first, using the new checked_at index. */
function deleteSql(cutoffIso: string) {
  return sql`
    DELETE FROM health_checks
    WHERE id IN (
      SELECT id FROM health_checks
      WHERE checked_at < ${cutoffIso}::timestamptz
      ORDER BY checked_at
      LIMIT ${DELETE_BATCH_SIZE}
    )
  `;
}

type ExecuteResult = { rowCount?: number | null; rows?: unknown[] };

function affectedRows(result: ExecuteResult): number {
  return result.rowCount ?? result.rows?.length ?? 0;
}

/**
 * Daily retention entry point: roll up complete UTC days into
 * monitor_daily_stats, then delete expired raw checks in bounded batches.
 *
 * Rollup failures abort the whole job — raw rows are never deleted unless
 * they have been aggregated first. The job is safe to rerun: the upsert
 * refreshes existing stats and the delete only touches rows before the cutoff.
 */
export async function runRetentionJob(env: Bindings): Promise<void> {
  const { health_check_retention_days: retentionDays, database_url } =
    getConfig(env);
  const now = new Date();
  const cutoff = retentionCutoff(now, retentionDays);
  // Today is never complete, so its checks stay raw even at the boundary.
  const todayStart = utcDayStart(now);
  const cutoffDay = cutoff.toISOString();

  const db = getDb(database_url);

  // Step 1: roll up BEFORE deleting anything. If this fails, no raw row may
  // be removed — otherwise its statistics would be lost permanently.
  let rolledUpDays = 0;
  try {
    const result = await withRetry(() =>
      db.execute(rollupSql(todayStart.toISOString())),
    );
    rolledUpDays = affectedRows(result);
    logger.info({ rolledUpDays, cutoffDay }, "Daily stats rollup completed");
  } catch (error) {
    logger.error(
      { retentionDays, cutoffDay, error },
      "Daily stats rollup failed; health check deletion aborted",
    );
    return;
  }

  // Step 2: bounded, ordered deletion of raw rows older than the cutoff.
  let deletedRows = 0;
  let batches = 0;
  let deletedThisBatch = 0;

  try {
    const deleteStatement = deleteSql(cutoffDay);
    do {
      const result = await withRetry(() => db.execute(deleteStatement));
      deletedThisBatch = affectedRows(result);
      deletedRows += deletedThisBatch;
      batches += 1;
      logger.info(
        { batch: batches, deleted: deletedThisBatch, deletedRows },
        "Expired health checks deleted",
      );
    } while (
      deletedThisBatch === DELETE_BATCH_SIZE &&
      batches < MAX_DELETE_BATCHES
    );
  } catch (error) {
    logger.error(
      { retentionDays, cutoffDay, deletedRows, error },
      "Health check retention delete failed",
    );
    throw error;
  }

  if (deletedThisBatch === DELETE_BATCH_SIZE) {
    logger.warn(
      { deletedRows, maxBatches: MAX_DELETE_BATCHES },
      "Retention batch budget reached; remaining rows continue in the next daily run",
    );
  }

  logger.info(
    { retentionDays, cutoffDay, rolledUpDays, deletedRows },
    "Health check retention completed",
  );
}
