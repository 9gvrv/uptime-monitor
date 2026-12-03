import { describe, expect, it } from "vitest";
import { parseConfig } from "../src/config.js";
import { TEST_ENV } from "./env.js";

function configWith(value?: string) {
  // Fresh object: parseConfig is uncached, but this keeps tests isolated.
  return parseConfig({
    ...TEST_ENV,
    HEALTH_CHECK_RETENTION_DAYS: value,
  });
}

describe("HEALTH_CHECK_RETENTION_DAYS", () => {
  it("defaults to 30 complete days when unset", () => {
    expect(configWith().health_check_retention_days).toBe(30);
  });

  it("coerces the Workers string binding to an integer", () => {
    expect(configWith("45").health_check_retention_days).toBe(45);
  });

  it.each(["6", "366", "not-a-number", "7.5"])("rejects %s", (value) => {
    expect(() => configWith(value)).toThrow(
      "Invalid environment configuration",
    );
  });
});
