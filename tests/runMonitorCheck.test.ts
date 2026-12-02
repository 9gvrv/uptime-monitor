import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkWebsite } from "../src/lib/checkWebsite.js";
import { sendEmail } from "../src/lib/email.js";
import { type Monitor, runMonitorCheck } from "../src/lib/runMonitorCheck.js";
import { TEST_ENV } from "./env.js";
import {
  createFakeDb,
  createFakeState,
  type FakeState,
  type Row,
} from "./fakeDb.js";

// Keep the real module (validationSchema imports ERROR_TYPES from it) and only
// stub the network call. Emails are stubbed too: tests never contact Gmail.
vi.mock("../src/lib/checkWebsite.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../src/lib/checkWebsite.js")>();
  return { ...actual, checkWebsite: vi.fn() };
});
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

const websiteResult = (status: "up" | "down") => ({
  url: monitor.url,
  checkedAt: NOW.toISOString(),
  status,
  isUp: status === "up",
  statusCode: status === "up" ? 200 : 503,
  finalUrl: monitor.url,
  redirectCount: 0,
  timings: { ttfbMs: 12, totalMs: 20 },
  error:
    status === "up"
      ? null
      : { type: "unexpected_status" as const, message: "503" },
});

const oldIncident = (): Row => ({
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
});

let state: FakeState;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  state = createFakeState();
  vi.mocked(checkWebsite).mockResolvedValue(websiteResult("up"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("runMonitorCheck", () => {
  it("saves the check and reschedules the monitor", async () => {
    const db = createFakeDb(state);

    const result = await runMonitorCheck(monitor, {
      db,
      region: "test",
      env: TEST_ENV,
    });

    expect(result).toMatchObject({ id: 1, status: "up", monitorId: 7 });
    expect(state.healthChecks[0]).toMatchObject({
      monitorId: 7,
      region: "test",
      status: "up",
    });
    expect(state.monitorUpdates[0]).toMatchObject({
      lastCheckedAt: expect.anything(),
      nextCheckAt: expect.anything(),
    });
  });

  it("records a null region when the caller has none", async () => {
    await runMonitorCheck(monitor, { db: createFakeDb(state), env: TEST_ENV });

    expect(state.healthChecks[0]).toMatchObject({ region: null });
  });

  it("uses the one-minute confirmation interval for failing checks", async () => {
    vi.mocked(checkWebsite).mockResolvedValue(websiteResult("down"));

    await runMonitorCheck(monitor, { db: createFakeDb(state), env: TEST_ENV });

    expect(state.healthChecks[0]?.status).toBe("down");
    expect(state.monitorUpdates[0]?.nextCheckAt).toEqual(
      new Date(NOW.getTime() + 60_000),
    );
    expect(state.incidents).toHaveLength(1);
  });

  it("does not throw when an incident email fails", async () => {
    state = createFakeState({ incidents: [oldIncident()] });
    const db = createFakeDb(state);
    vi.mocked(checkWebsite).mockResolvedValue(websiteResult("down"));
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("gmail unavailable"));

    await expect(
      runMonitorCheck(monitor, { db, env: TEST_ENV }),
    ).resolves.toMatchObject({ status: "down", monitorId: 7 });

    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(state.incidents[0]?.alertedAt).toBeNull();
    expect(state.monitorUpdates[0]).toMatchObject({
      lastCheckedAt: expect.anything(),
    });
  });
});
