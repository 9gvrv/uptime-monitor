import { and, eq, isNull, sql } from "drizzle-orm";
import type { Bindings } from "../config.js";
import type { Database } from "../db/connection.js";
import { withRetry } from "../db/dbUtils.js";
import {
  type healthChecks,
  incidents,
  type monitors,
} from "../modules/monitors/schema.js";
import { users } from "../modules/users/schema.js";
import { sendEmail } from "./email.js";
import { logger } from "./logger.js";

type Monitor = typeof monitors.$inferSelect;
type HealthCheck = typeof healthChecks.$inferSelect;
type Incident = typeof incidents.$inferSelect;

/** Re-check a failing monitor every minute until the alert threshold is met. */
const CONFIRMATION_INTERVAL_MS = 60_000;
const DEFAULT_ALERT_AFTER_SECONDS = 300;

function checkTime(healthCheck: HealthCheck): Date {
  return healthCheck.checkedAt instanceof Date
    ? healthCheck.checkedAt
    : new Date();
}

function confirmationTime(now: Date): Date {
  return new Date(now.getTime() + CONFIRMATION_INTERVAL_MS);
}

function isoDate(value: Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (hours > 0 || minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return `${parts.join(" ")} (${ms} ms)`;
}

async function findOpenIncident(
  db: Database,
  monitorId: number,
): Promise<Incident | undefined> {
  // The partial unique index guarantees there is at most one open incident.
  const rows = await withRetry(() =>
    db
      .select()
      .from(incidents)
      .where(
        and(eq(incidents.monitorId, monitorId), isNull(incidents.resolvedAt)),
      ),
  );
  return rows[0];
}

/** Only verified owners receive incident mail. */
async function verifiedRecipient(
  db: Database,
  userId: number,
): Promise<string | null> {
  const rows = await withRetry(() =>
    db
      .select({
        email: users.email,
        emailVerifiedAt: users.email_verified_at,
      })
      .from(users)
      .where(eq(users.id, userId)),
  );
  const user = rows[0];
  return user?.emailVerifiedAt ? user.email : null;
}

async function clearAlertStamp(
  db: Database,
  incidentId: number,
  monitorId: number,
  stampedAt: Date,
): Promise<void> {
  try {
    await withRetry(() =>
      db
        .update(incidents)
        .set({ alertedAt: null, updatedAt: stampedAt })
        // Only clear our own stamp, never one written by a concurrent check.
        .where(
          and(eq(incidents.id, incidentId), eq(incidents.alertedAt, stampedAt)),
        ),
    );
  } catch (error) {
    logger.error(
      { err: error, incidentId, monitorId },
      "Failed to clear alert stamp after email error",
    );
  }
}

async function clearRecoveryStamp(
  db: Database,
  incidentId: number,
  monitorId: number,
  stampedAt: Date,
): Promise<void> {
  try {
    await withRetry(() =>
      db
        .update(incidents)
        .set({ recoveryNotifiedAt: null, updatedAt: stampedAt })
        .where(
          and(
            eq(incidents.id, incidentId),
            eq(incidents.recoveryNotifiedAt, stampedAt),
          ),
        ),
    );
  } catch (error) {
    logger.error(
      { err: error, incidentId, monitorId },
      "Failed to clear recovery stamp after email error",
    );
  }
}

async function sendFailureEmail(
  monitor: Monitor,
  incident: Incident,
  db: Database,
  env: Bindings,
  now: Date,
): Promise<void> {
  if (monitor.alertsEnabled === false) return;

  try {
    const to = await verifiedRecipient(db, monitor.userId);
    if (!to) return;

    await sendEmail(env, {
      to,
      subject: `Uptime alert: ${monitor.name} is down`,
      text: [
        `${monitor.name} (${monitor.url}) is down.`,
        `Incident started: ${isoDate(incident.startedAt)}`,
        `Consecutive failed checks: ${incident.failureCount}`,
      ].join("\n"),
    });
  } catch (error) {
    // Email delivery must never fail the health-check run. Clearing the stamp
    // lets a later check retry without sending a duplicate on success.
    logger.error(
      { err: error, incidentId: incident.id, monitorId: monitor.id },
      "Failed to send down alert email",
    );
    await clearAlertStamp(db, incident.id, monitor.id, now);
  }
}

async function sendRecoveryEmail(
  monitor: Monitor,
  incident: Incident,
  db: Database,
  env: Bindings,
  now: Date,
): Promise<void> {
  if (monitor.alertsEnabled === false) return;

  try {
    const to = await verifiedRecipient(db, monitor.userId);
    if (!to) return;

    const resolvedAt = incident.resolvedAt ?? now;
    const durationMs = Math.max(
      0,
      resolvedAt.getTime() - new Date(incident.startedAt).getTime(),
    );

    await sendEmail(env, {
      to,
      subject: `Uptime recovered: ${monitor.name} is up`,
      text: [
        `${monitor.name} (${monitor.url}) is back up.`,
        `Incident started: ${isoDate(incident.startedAt)}`,
        `Resolved: ${isoDate(resolvedAt)}`,
        `Duration: ${formatDuration(durationMs)}`,
      ].join("\n"),
    });
  } catch (error) {
    logger.error(
      { err: error, incidentId: incident.id, monitorId: monitor.id },
      "Failed to send recovery email",
    );
    await clearRecoveryStamp(db, incident.id, monitor.id, now);
  }
}

async function handleUp(
  monitor: Monitor,
  db: Database,
  env: Bindings,
  now: Date,
): Promise<{ nextCheckAt: Date | null }> {
  const open = await findOpenIncident(db, monitor.id);
  if (!open) return { nextCheckAt: null };

  // Conditional resolve: if another check resolved it first, we have nothing
  // left to do (and must not send a second recovery mail).
  const [resolved] = await withRetry(() =>
    db
      .update(incidents)
      .set({ resolvedAt: now, updatedAt: now })
      .where(and(eq(incidents.id, open.id), isNull(incidents.resolvedAt)))
      .returning(),
  );
  if (!resolved) return { nextCheckAt: null };

  // A recovery email only follows a failure email that was actually sent.
  if (!resolved.alertedAt || resolved.recoveryNotifiedAt) {
    return { nextCheckAt: null };
  }

  const [locked] = await withRetry(() =>
    db
      .update(incidents)
      .set({ recoveryNotifiedAt: now, updatedAt: now })
      .where(
        and(
          eq(incidents.id, resolved.id),
          isNull(incidents.recoveryNotifiedAt),
        ),
      )
      .returning(),
  );
  if (!locked) return { nextCheckAt: null };

  await sendRecoveryEmail(monitor, locked, db, env, now);
  return { nextCheckAt: null };
}

async function handleDown(
  monitor: Monitor,
  db: Database,
  env: Bindings,
  now: Date,
): Promise<{ nextCheckAt: Date | null }> {
  let incident = await findOpenIncident(db, monitor.id);

  if (!incident) {
    const [inserted] = await withRetry(() =>
      db
        .insert(incidents)
        .values({
          monitorId: monitor.id,
          startedAt: now,
          lastSeenAt: now,
          failureCount: 1,
          resolvedAt: null,
          alertedAt: null,
          recoveryNotifiedAt: null,
          createdAt: now,
          updatedAt: now,
        })
        // The target is the partial unique index, so a concurrent insert of
        // the same open incident is a no-op instead of an error.
        .onConflictDoNothing({
          target: incidents.monitorId,
          where: sql`${incidents.resolvedAt} is null`,
        })
        .returning(),
    );
    if (inserted) return { nextCheckAt: confirmationTime(now) };

    // Another check won the insert race. Continue with its incident.
    incident = await findOpenIncident(db, monitor.id);
    if (!incident) return { nextCheckAt: null };
  }

  const [updated] = await withRetry(() =>
    db
      .update(incidents)
      .set({
        failureCount: sql`${incidents.failureCount} + 1`,
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(and(eq(incidents.id, incident.id), isNull(incidents.resolvedAt)))
      .returning(),
  );
  const current: Incident = updated ?? {
    ...incident,
    failureCount: incident.failureCount + 1,
  };

  if (current.alertedAt) return { nextCheckAt: null };

  const alertAfterSeconds =
    monitor.alertAfterSeconds ?? DEFAULT_ALERT_AFTER_SECONDS;
  const sustainedMs = now.getTime() - new Date(current.startedAt).getTime();
  if (sustainedMs < alertAfterSeconds * 1000) {
    return { nextCheckAt: confirmationTime(now) };
  }

  // Idempotency lock: exactly one of the overlapping failing checks can flip
  // alertedAt, hence exactly one failure email.
  const [locked] = await withRetry(() =>
    db
      .update(incidents)
      .set({ alertedAt: now, updatedAt: now })
      .where(
        and(
          eq(incidents.id, current.id),
          isNull(incidents.alertedAt),
          isNull(incidents.resolvedAt),
        ),
      )
      .returning(),
  );
  if (!locked) return { nextCheckAt: null };

  await sendFailureEmail(monitor, locked, db, env, now);
  return { nextCheckAt: null };
}

/**
 * Advance incident state for a just-persisted health check.
 *
 * The returned `nextCheckAt` is only set while a failing incident still needs
 * confirmation, so long-interval monitors reach the alert threshold promptly.
 */
export async function handleIncidentState(
  monitor: Monitor,
  healthCheck: HealthCheck,
  db: Database,
  env: Bindings,
): Promise<{ nextCheckAt: Date | null }> {
  // Degraded is informational: no incident is opened, resolved or notified.
  if (healthCheck.status === "degraded") return { nextCheckAt: null };

  const now = checkTime(healthCheck);
  if (healthCheck.status === "up") {
    return handleUp(monitor, db, env, now);
  }
  return handleDown(monitor, db, env, now);
}
