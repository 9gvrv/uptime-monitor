import {
  date,
  doublePrecision,
  integer,
  pgTable,
  primaryKey,
  timestamp,
} from "drizzle-orm/pg-core";
import { monitors } from "../monitors/schema.js";

/**
 * Rolled-up daily counters for each monitor, keyed by UTC calendar day.
 *
 * Raw rows live in health_checks only for the retention window; this table is
 * the durable record. The composite primary key is also the conflict target
 * used by the retention cron's idempotent INSERT ... ON CONFLICT upsert, so
 * reruns (and late-arriving checks for a boundary day) fold into the same row.
 */
export const monitorDailyStats = pgTable(
  "monitor_daily_stats",
  {
    monitorId: integer("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),

    day: date("day").notNull(),

    totalChecks: integer("total_checks").notNull(),
    upChecks: integer("up_checks").notNull(),
    downChecks: integer("down_checks").notNull(),
    degradedChecks: integer("degraded_checks").notNull(),

    // Null when no raw check supplied a timing for that day (e.g. all down).
    avgTtfbMs: doublePrecision("avg_ttfb_ms"),
    avgTotalMs: doublePrecision("avg_total_ms"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.monitorId, table.day] })],
);
