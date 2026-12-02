import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "../src/lib/email.js";
import { handleIncidentState } from "../src/lib/incidents.js";
import type { HealthCheck, Monitor } from "../src/lib/runMonitorCheck.js";
import { TEST_ENV } from "./env.js";
import { createFakeDb, createFakeState, type Row } from "./fakeDb.js";

// No real Gmail calls: incident tests always use this stub.
vi.mock("../src/lib/email.js", () => ({ sendEmail: vi.fn() }));

const NOW = new Date("2026-12-02T12:00:00.000Z");

const monitor: Monitor = {
  id: 7,
  userId: 1,
  groupId: null,
  name: "Example",
  url: "https://example.com",
  isActive: true,
  intervalSeconds: 300,
  timeoutMs: 5000,
  alertsEnabled: true,
  alertAfterSeconds: 300,
  nextCheckAt: NOW,
  lastCheckedAt: null,
  certificateCheckEnabled: true,
  nextCertificateCheckAt: NOW,
  createdAt: NOW,
  updatedAt: NOW,
};

const healthCheck = (
  status: "up" | "down" | "degraded",
  checkedAt = NOW,
): HealthCheck => ({
  id: 1,
  monitorId: monitor.id,
  status,
  statusCode: status === "up" ? 200 : 503,
  finalUrl: monitor.url,
  redirectCount: 0,
  ttfbMs: 5,
  totalMs: 10,
  errorType: null,
  errorMessage: null,
  region: null,
  checkedAt,
});

const openIncident = (overrides: Row = {}): Row => ({
  id: 1,
  monitorId: monitor.id,
  startedAt: new Date(NOW.getTime() - 310_000),
  resolvedAt: null,
  lastSeenAt: new Date(NOW.getTime() - 10_000),
  failureCount: 2,
  alertedAt: null,
  recoveryNotifiedAt: null,
  createdAt: new Date(NOW.getTime() - 310_000),
  updatedAt: new Date(NOW.getTime() - 10_000),
  ...overrides,
});

const emailCall = (index: number) =>
  vi.mocked(sendEmail).mock.calls[index]?.[1];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("handleIncidentState", () => {
  it("opens an incident on the first down check and schedules a 60s confirmation", async () => {
    const state = createFakeState();
    const db = createFakeDb(state);

    const result = await handleIncidentState(
      monitor,
      healthCheck("down"),
      db,
      TEST_ENV,
    );

    expect(result.nextCheckAt?.getTime()).toBe(NOW.getTime() + 60_000);
    expect(state.incidents).toHaveLength(1);
    expect(state.incidents[0]).toMatchObject({
      monitorId: monitor.id,
      failureCount: 1,
      resolvedAt: null,
      alertedAt: null,
      startedAt: NOW,
      lastSeenAt: NOW,
    });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends exactly one alert once the 300s threshold is crossed", async () => {
    const state = createFakeState({ incidents: [openIncident()] });
    const db = createFakeDb(state);

    const first = await handleIncidentState(
      monitor,
      healthCheck("down"),
      db,
      TEST_ENV,
    );
    expect(first.nextCheckAt).toBeNull();
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(emailCall(0)).toMatchObject({
      to: "owner@example.com",
      subject: "Uptime alert: Example is down",
    });
    expect(emailCall(0)?.text).toContain("https://example.com");
    expect(emailCall(0)?.text).toContain("2026-12-02T11:54:50.000Z");
    expect(emailCall(0)?.text).toContain("Consecutive failed checks: 3");
    expect(state.incidents[0]?.alertedAt).toEqual(NOW);

    const later = new Date(NOW.getTime() + 60_000);
    const second = await handleIncidentState(
      monitor,
      healthCheck("down", later),
      db,
      TEST_ENV,
    );
    expect(second.nextCheckAt).toBeNull();
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("does not alert before the threshold and keeps 60s confirmations", async () => {
    const state = createFakeState({
      incidents: [
        openIncident({ startedAt: new Date(NOW.getTime() - 120_000) }),
      ],
    });
    const db = createFakeDb(state);

    const result = await handleIncidentState(
      monitor,
      healthCheck("down"),
      db,
      TEST_ENV,
    );

    expect(result.nextCheckAt?.getTime()).toBe(NOW.getTime() + 60_000);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(state.incidents[0]?.alertedAt).toBeNull();
  });

  it("sends no second alert for duplicate concurrent down checks", async () => {
    const state = createFakeState({ incidents: [openIncident()] });
    const db = createFakeDb(state);

    await Promise.all([
      handleIncidentState(monitor, healthCheck("down"), db, TEST_ENV),
      handleIncidentState(monitor, healthCheck("down"), db, TEST_ENV),
    ]);

    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("opens only one incident for duplicate concurrent first down checks", async () => {
    const state = createFakeState();
    const db = createFakeDb(state);

    await Promise.all([
      handleIncidentState(monitor, healthCheck("down"), db, TEST_ENV),
      handleIncidentState(monitor, healthCheck("down"), db, TEST_ENV),
    ]);

    expect(state.incidents).toHaveLength(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("resolves an incident and sends one recovery email after an alert", async () => {
    const state = createFakeState({
      incidents: [
        openIncident({ alertedAt: new Date(NOW.getTime() - 60_000) }),
      ],
    });
    const db = createFakeDb(state);

    const resolved = await handleIncidentState(
      monitor,
      healthCheck("up"),
      db,
      TEST_ENV,
    );

    expect(resolved.nextCheckAt).toBeNull();
    expect(state.incidents[0]?.resolvedAt).toEqual(NOW);
    expect(state.incidents[0]?.recoveryNotifiedAt).toEqual(NOW);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(emailCall(0)).toMatchObject({
      to: "owner@example.com",
      subject: "Uptime recovered: Example is up",
    });
    expect(emailCall(0)?.text).toContain("https://example.com");
    expect(emailCall(0)?.text).toContain("Duration:");

    // A later up check has no open incident and must not notify again.
    await handleIncidentState(
      monitor,
      healthCheck("up", new Date(NOW.getTime() + 60_000)),
      db,
      TEST_ENV,
    );
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("does not send a recovery email when no failure alert was sent", async () => {
    const state = createFakeState({ incidents: [openIncident()] });
    const db = createFakeDb(state);

    await handleIncidentState(monitor, healthCheck("up"), db, TEST_ENV);

    expect(state.incidents[0]?.resolvedAt).toEqual(NOW);
    expect(state.incidents[0]?.recoveryNotifiedAt).toBeNull();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("treats degraded checks as a no-op", async () => {
    const incident = openIncident();
    const state = createFakeState({ incidents: [{ ...incident }] });
    const db = createFakeDb(state);

    const result = await handleIncidentState(
      monitor,
      healthCheck("degraded"),
      db,
      TEST_ENV,
    );

    expect(result.nextCheckAt).toBeNull();
    expect(state.incidents[0]).toEqual(incident);
    expect(sendEmail).not.toHaveBeenCalled();

    const empty = createFakeState();
    await handleIncidentState(
      monitor,
      healthCheck("degraded"),
      createFakeDb(empty),
      TEST_ENV,
    );
    expect(empty.incidents).toHaveLength(0);
  });

  it("maintains incident state but skips mail for unverified owners", async () => {
    const state = createFakeState({
      incidents: [openIncident()],
      user: { id: 1, email: "owner@example.com", emailVerifiedAt: null },
    });
    const db = createFakeDb(state);

    await handleIncidentState(monitor, healthCheck("down"), db, TEST_ENV);

    expect(sendEmail).not.toHaveBeenCalled();
    expect(state.incidents[0]?.alertedAt).toEqual(NOW);
  });

  it("clears the alert stamp and retries when email delivery fails", async () => {
    const state = createFakeState({ incidents: [openIncident()] });
    const db = createFakeDb(state);
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("gmail unavailable"));

    await expect(
      handleIncidentState(monitor, healthCheck("down"), db, TEST_ENV),
    ).resolves.toEqual({ nextCheckAt: null });
    expect(state.incidents[0]?.alertedAt).toBeNull();

    // A following check can acquire the lock again and send successfully.
    await handleIncidentState(
      monitor,
      healthCheck("down", new Date(NOW.getTime() + 60_000)),
      db,
      TEST_ENV,
    );
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(state.incidents[0]?.alertedAt).toEqual(
      new Date(NOW.getTime() + 60_000),
    );
  });
});
