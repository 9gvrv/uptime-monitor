import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CERTIFICATE_CHECK_CRON } from "../src/certificateCron.js";
import { logger } from "../src/lib/logger.js";
import { RETENTION_CRON } from "../src/retentionCron.js";
import worker from "../src/worker.js";
import { TEST_ENV } from "./env.js";

const mocks = vi.hoisted(() => ({
  certificate: vi.fn(() => Promise.resolve()),
  health: vi.fn(() => Promise.resolve()),
  retention: vi.fn(() => Promise.resolve()),
  fetch: vi.fn(),
}));

vi.mock("../src/app.js", () => ({
  default: () => ({ fetch: mocks.fetch }),
}));
vi.mock("../src/certificateCron.js", () => ({
  CERTIFICATE_CHECK_CRON: "7 * * * *",
  runScheduledCertificateChecks: mocks.certificate,
}));
vi.mock("../src/cron.js", () => ({
  runScheduledChecks: mocks.health,
}));
vi.mock("../src/retentionCron.js", () => ({
  RETENTION_CRON: "23 3 * * *",
  runRetentionJob: mocks.retention,
}));

type ScheduledControllerLike = {
  cron: string;
  scheduledTime: number;
  noRetry: () => void;
};

function dispatch(cron: string): Promise<void> {
  const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
  const controller: ScheduledControllerLike = {
    cron,
    scheduledTime: Date.now(),
    noRetry: vi.fn(),
  };
  // The handler has no awaits before waitUntil, so the promise is registered
  // synchronously and can be awaited here.
  void worker.scheduled(controller, TEST_ENV, ctx);
  return ctx.waitUntil.mock.calls[0]?.[0] as Promise<void>;
}

beforeEach(() => {
  mocks.certificate.mockReset().mockImplementation(() => Promise.resolve());
  mocks.health.mockReset().mockImplementation(() => Promise.resolve());
  mocks.retention.mockReset().mockImplementation(() => Promise.resolve());
  vi.spyOn(logger, "fatal").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("scheduled handler dispatch", () => {
  it("routes the retention cron to runRetentionJob", async () => {
    const pending = dispatch(RETENTION_CRON);
    await pending;

    expect(mocks.retention).toHaveBeenCalledWith(TEST_ENV);
    expect(mocks.health).not.toHaveBeenCalled();
    expect(mocks.certificate).not.toHaveBeenCalled();
  });

  it("routes the health-check cron to runScheduledChecks", async () => {
    await dispatch("* * * * *");

    expect(mocks.health).toHaveBeenCalledWith(TEST_ENV, TEST_ENV.REGION);
    expect(mocks.retention).not.toHaveBeenCalled();
    expect(mocks.certificate).not.toHaveBeenCalled();
  });

  it("routes the certificate cron to the certificate runner", async () => {
    await dispatch(CERTIFICATE_CHECK_CRON);

    expect(mocks.certificate).toHaveBeenCalledWith(TEST_ENV);
    expect(mocks.health).not.toHaveBeenCalled();
    expect(mocks.retention).not.toHaveBeenCalled();
  });

  it("logs rejected runs as fatal through waitUntil", async () => {
    const failure = new Error("retention boom");
    mocks.retention.mockImplementationOnce(() => Promise.reject(failure));

    await dispatch(RETENTION_CRON);

    expect(logger.fatal).toHaveBeenCalledWith(
      failure,
      "Scheduled check run failed",
    );
  });
});
