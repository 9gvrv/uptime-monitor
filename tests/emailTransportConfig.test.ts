import { describe, expect, it } from "vitest";
import { parseConfig } from "../src/config.js";
import { TEST_ENV } from "./env.js";

const gmailBindings = () => ({
  ...TEST_ENV,
  NODE_ENV: "production",
  GMAIL_CLIENT_ID: "client-id",
  GMAIL_CLIENT_SECRET: "client-secret",
  GMAIL_REFRESH_TOKEN: "refresh-token",
  EMAIL_FROM: "monitor@example.com",
});

describe("EMAIL_TRANSPORT", () => {
  it.each(["development", "test"])("defaults %s to log", (nodeEnv) => {
    expect(
      parseConfig({ ...TEST_ENV, NODE_ENV: nodeEnv }).email_transport,
    ).toBe("log");
  });

  it("defaults production to Gmail", () => {
    expect(parseConfig(gmailBindings()).email_transport).toBe("gmail");
  });

  it("allows an explicit Gmail opt-in outside production with credentials", () => {
    expect(
      parseConfig({
        ...TEST_ENV,
        EMAIL_TRANSPORT: "gmail",
        GMAIL_CLIENT_ID: "client-id",
        GMAIL_CLIENT_SECRET: "client-secret",
        GMAIL_REFRESH_TOKEN: "refresh-token",
        EMAIL_FROM: "monitor@example.com",
      }).email_transport,
    ).toBe("gmail");
  });

  it("rejects log transport in production", () => {
    expect(() =>
      parseConfig({
        ...gmailBindings(),
        EMAIL_TRANSPORT: "log",
      }),
    ).toThrow("EMAIL_TRANSPORT must be gmail in production");
  });

  it("requires Gmail credentials for production", () => {
    expect(() =>
      parseConfig({
        ...TEST_ENV,
        NODE_ENV: "production",
      }),
    ).toThrow("Invalid environment configuration");
  });

  it("rejects unknown transports", () => {
    expect(() =>
      parseConfig({ ...TEST_ENV, EMAIL_TRANSPORT: "resend" }),
    ).toThrow("Invalid environment configuration");
  });
});
