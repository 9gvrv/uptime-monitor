import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import type { ErrorType } from "../../lib/checkWebsite.js";
import { groups } from "../groups/schema.js";
import { users } from "../users/schema.js";

export const checkStatus = pgEnum("check_status", ["up", "down", "degraded"]);

export const monitors = pgTable(
  "monitors",
  {
    id: serial("id").primaryKey(),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    groupId: integer("group_id").references(() => groups.id, {
      onDelete: "set null",
    }),

    name: varchar("name", { length: 100 }).notNull(),
    url: varchar("url", { length: 2048 }).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    // camelCase in TypeScript/JSON, snake_case in Postgres — matches the
    // convention used by every other column in this schema.
    intervalSeconds: integer("interval_seconds").default(300).notNull(),
    timeoutMs: integer("timeout_ms").default(5000).notNull(),

    // Incident alerts. Defaults keep every existing monitor opted in with a
    // five-minute sustained-failure threshold; v1 has no API to change them.
    alertsEnabled: boolean("alerts_enabled").default(true).notNull(),
    alertAfterSeconds: integer("alert_after_seconds").default(300).notNull(),

    // Scheduling state used by the cron handler. New monitors are due right
    // away; after every check the runner pushes nextCheckAt out by one
    // interval and records when the check actually happened.
    nextCheckAt: timestamp("next_check_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),

    // TLS certificate monitoring is opt-out. The separate cron only inspects
    // https:// monitors, but owners can turn it off per monitor via PUT.
    certificateCheckEnabled: boolean("certificate_check_enabled")
      .default(true)
      .notNull(),

    // Due/claim state for the certificate cron, mirroring nextCheckAt. The
    // runner pushes this out by a day after each successful check.
    nextCertificateCheckAt: timestamp("next_certificate_check_at", {
      withTimezone: true,
    })
      .default(sql`now()`)
      .notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ix_monitors_user_id").on(table.userId),
    index("ix_monitors_group_id").on(table.groupId),
    // The cron query filters on next_check_at <= now() and orders by it.
    index("ix_monitors_next_check_at").on(table.nextCheckAt),
    // Same pattern for the hourly certificate cron.
    index("ix_monitors_next_certificate_check_at").on(
      table.nextCertificateCheckAt,
    ),
    // Enforce one monitor per URL per user at the database level. The
    // SELECT-then-INSERT check in the POST route is only a friendly pre-check;
    // this constraint is what actually prevents duplicates under concurrency.
    uniqueIndex("uq_monitors_user_id_url").on(table.userId, table.url),
  ],
);

/**
 * One incident = one continuous failing period for a monitor. `resolvedAt`
 * marks the end (status is implicit); the alert flags are the email
 * idempotency keys, guarded by conditional UPDATEs so overlapping checks can
 * never send the same notification twice.
 */
export const incidents = pgTable(
  "incidents",
  {
    id: serial("id").primaryKey(),

    monitorId: integer("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),

    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull(),

    failureCount: integer("failure_count").default(0).notNull(),
    alertedAt: timestamp("alerted_at", { withTimezone: true }),
    recoveryNotifiedAt: timestamp("recovery_notified_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ix_incidents_monitor_id").on(
      table.monitorId,
      table.startedAt.desc(),
    ),
    // At most one unresolved incident per monitor, enforced by the database
    // so two concurrent "first down" checks cannot open two incidents.
    uniqueIndex("ux_incidents_open_per_monitor")
      .on(table.monitorId)
      .where(sql`${table.resolvedAt} is null`),
  ],
);

export const healthChecks = pgTable(
  "health_checks",
  {
    id: serial("id").primaryKey(),

    monitorId: integer("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),

    status: checkStatus("status").notNull(),

    statusCode: smallint("status_code"),
    finalUrl: text("final_url"),
    redirectCount: smallint("redirect_count").notNull().default(0),

    ttfbMs: integer("ttfb_ms"),
    totalMs: integer("total_ms").notNull(),

    errorType: text("error_type").$type<ErrorType>(),
    errorMessage: text("error_message"),

    region: text("region"),

    checkedAt: timestamp("checked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ix_health_checks_monitor_id").on(table.monitorId, table.checkedAt),
    // The retention cron deletes old rows by checked_at alone, independently
    // of any monitor. Without a leading checked_at index that global DELETE
    // would scan the whole table.
    index("ix_health_checks_checked_at").on(table.checkedAt),
  ],
);
