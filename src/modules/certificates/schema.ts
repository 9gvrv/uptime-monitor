import {
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import { monitors } from "../monitors/schema.js";

/**
 * The TLS handshake outcome. `invalid` means the handshake completed but the
 * certificate failed verification (expired, self-signed, hostname mismatch);
 * `error` means the check could not be completed at all (timeout, DNS, etc.).
 */
export const certificateStatus = pgEnum("certificate_status", [
  "valid",
  "invalid",
  "error",
]);

/**
 * Latest certificate snapshot per monitor — one row, upserted on every check.
 * `monitor_id` is the primary key, so there is deliberately no history here.
 * Days until expiry is derived at read time from `valid_to`, never stored.
 */
export const certificateChecks = pgTable("certificate_checks", {
  monitorId: integer("monitor_id")
    .primaryKey()
    .references(() => monitors.id, { onDelete: "cascade" }),

  status: certificateStatus("status").notNull(),

  subject: text("subject"),
  issuer: text("issuer"),
  serialNumber: varchar("serial_number", { length: 128 }),
  fingerprintSha256: varchar("fingerprint_sha256", { length: 128 }),
  validFrom: timestamp("valid_from", { withTimezone: true }),
  validTo: timestamp("valid_to", { withTimezone: true }),
  protocol: varchar("protocol", { length: 16 }),

  errorCode: text("error_code"),
  errorMessage: text("error_message"),

  checkedAt: timestamp("checked_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
