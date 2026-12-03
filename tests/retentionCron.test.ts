import { type SQL, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bindings } from "../src/config.js";
import { logger } from "../src/lib/logger.js";
import {
  RETENTION_CRON,
  retentionCutoff,
  runRetentionJob,
  utcDayStart,
} from "../src/retentionCron.js";
import { TEST_ENV } from "./env.js";

// getDb() is the only external dependency of the retention runner. Keeping
// the fake in vi.hoisted makes it available to the hoisted vi.mock factory.
const { execute, getDb } = vi.hoisted(() => {
  const execute = vi.fn();
  const getDb = vi.fn(() => ({ execute }));
  return { execute, getDb };
});

vi.mock("../src/db/connection.js", () => ({ getDb }));

const dialect = new PgDialect();

function rendered(query: unknown): { sql: string; params: unknown[] } {
  // Drizzle's execute() receives a SQL object; render it to inspect the query
  // shape without touching a database.
  return dialect.sqlToQuery(query as SQL) as {
    sql: string;
    params: unknown[];
  };
}

function calls(): ReturnType<typeof rendered>[] {
  return execute.mock.calls.map(([query]) => rendered(query));
}

function envWith(retentionDays?: string): Bindings {
  // A fresh object each time: getConfig() caches by binding identity.
  return { ...TEST_ENV, HEALTH_CHECK_RETENTION_DAYS: retentionDays };
}

beforeEach(() => {
  execute.mockReset();
  execute.mockResolvedValue({ rows: [], rowCount: 0 });
  getDb.mockClear();
  vi.spyOn(logger, "info").mockImplementation(() => {});
  vi.spyOn(logger, "warn").mockImplementation(() => {});
  vi.spyOn(logger, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("retention cutoff", () => {
  it("uses midnight UTC N days ago, not a floating N*24h timestamp", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T15:23:45.000Z"));

    expect(
      utcDayStart(new Date("2026-12-03T15:23:45.000Z")).toISOString(),
    ).toBe("2026-12-03T00:00:00.000Z");
    expect(
      retentionCutoff(new Date("2026-12-03T15:23:45.000Z"), 30).toISOString(),
    ).toBe("2026-11-03T00:00:00.000Z");

    await runRetentionJob(envWith("30"));

    const deleteCall = calls().find((query) =>
      query.sql.includes("DELETE FROM health_checks"),
    );
    expect(deleteCall).toBeDefined();
    // A floating cutoff would be 2026-11-03T15:23:45.000Z.
    expect(deleteCall?.params[0]).toBe("2026-11-03T00:00:00.000Z");
  });

  it("subtracts calendar days across month boundaries", () => {
    expect(
      retentionCutoff(new Date("2026-03-02T12:00:00.000Z"), 7).toISOString(),
    ).toBe("2026-02-23T00:00:00.000Z");
    expect(
      retentionCutoff(new Date("2026-01-01T00:30:00.000Z"), 7).toISOString(),
    ).toBe("2025-12-25T00:00:00.000Z");
  });
});

describe("rollup / delete ordering", () => {
  it("rolls up complete days before deleting any raw rows", async () => {
    await runRetentionJob(envWith());

    const queries = calls();
    expect(queries).toHaveLength(2);
    expect(queries[0]?.sql).toContain("INSERT INTO monitor_daily_stats");
    expect(queries[1]?.sql).toContain("DELETE FROM health_checks");

    // Only complete days are aggregated: today's midnight, not a floating now.
    expect(queries[0]?.params[0]).toMatch(/T00:00:00\.000Z$/);
  });

  it("aborts the delete when the rollup throws", async () => {
    execute.mockRejectedValueOnce(new Error("rollup failed"));

    await runRetentionJob(envWith("30"));

    expect(execute).toHaveBeenCalledTimes(1);
    expect(calls()[0]?.sql).toContain("INSERT INTO monitor_daily_stats");
    expect(calls().some((query) => query.sql.includes("DELETE"))).toBe(false);
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        retentionDays: 30,
        error: expect.any(Error),
      }),
      expect.stringContaining("deletion aborted"),
    );
  });
});

describe("generated SQL shape", () => {
  it("uses an idempotent ON CONFLICT upsert keyed by (monitor_id, day)", async () => {
    await runRetentionJob(envWith());

    const rollup = calls()[0];
    expect(rollup?.sql).toContain("ON CONFLICT (monitor_id, day) DO UPDATE");
    expect(rollup?.sql).toContain("excluded.total_checks");
    expect(rollup?.sql).toContain("excluded.avg_ttfb_ms");
    expect(rollup?.sql).toContain("updated_at = now()");
    expect(rollup?.sql).toContain("count(*) FILTER");
    expect(rollup?.sql).toContain("GROUP BY 1, 2");
    expect(rollup?.sql).toContain("checked_at < $1::timestamptz");
  });

  it("deletes the oldest expired rows first, in bounded batches", async () => {
    await runRetentionJob(envWith());

    const del = calls()[1];
    expect(del?.sql).toContain("DELETE FROM health_checks");
    expect(del?.sql).toContain("WHERE id IN (");
    expect(del?.sql).toContain("ORDER BY checked_at");
    expect(del?.sql).toContain("LIMIT $2");
    expect(del?.params[1]).toBe(5000);
  });
});

describe("batch budget", () => {
  it("stops after ten full batches and reports remaining work", async () => {
    execute
      .mockResolvedValueOnce({ rows: [], rowCount: 3 }) // rollup: 3 days
      .mockResolvedValue({ rows: [], rowCount: 5000 }); // every delete batch is full

    await runRetentionJob(envWith("14"));

    // One rollup + at most MAX_DELETE_BATCHES deletes.
    expect(execute).toHaveBeenCalledTimes(11);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ deletedRows: 50_000, maxBatches: 10 }),
      expect.stringContaining("remaining rows continue in the next daily run"),
    );
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        retentionDays: 14,
        rolledUpDays: 3,
        deletedRows: 50_000,
        cutoffDay: expect.any(String),
      }),
      expect.stringContaining("retention completed"),
    );
  });

  it("stops early on a partial batch and does not report remaining work", async () => {
    execute
      .mockResolvedValueOnce({ rows: [], rowCount: 2 })
      .mockResolvedValueOnce({ rows: [], rowCount: 5000 })
      .mockResolvedValueOnce({ rows: [], rowCount: 123 });

    await runRetentionJob(envWith());

    expect(execute).toHaveBeenCalledTimes(3);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ deletedRows: 5123 }),
      expect.stringContaining("retention completed"),
    );
  });
});

it("registers the daily UTC cron expression", () => {
  expect(RETENTION_CRON).toBe("23 3 * * *");
});

// Keep the sql import honest: rendered() is typed against SQL objects, and
// this assertion documents that drizzle's template still produces one.
it("renders drizzle SQL objects", () => {
  expect(rendered(sql`select 1`).sql).toBe("select 1");
});
