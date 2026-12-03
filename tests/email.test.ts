import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Bindings } from "../src/config.js";
import { sendEmail } from "../src/lib/email.js";
import { TEST_ENV } from "./env.js";

const mockFetch = vi.fn();
let credentials = 0;

/** Fresh env object (fresh config cache) with a distinct refresh token. */
const prodEnv = (): Bindings => ({
  ...TEST_ENV,
  NODE_ENV: "production",
  GMAIL_CLIENT_ID: "client-id",
  GMAIL_CLIENT_SECRET: "client-secret",
  GMAIL_REFRESH_TOKEN: `refresh-token-${++credentials}`,
  EMAIL_FROM: "Uptime Monitor <me@gmail.com>",
});

const tokenResponse = () =>
  new Response(
    JSON.stringify({ access_token: "access-token", expires_in: 3600 }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  );

const sendResponse = () =>
  new Response(JSON.stringify({ id: "message-id" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const decodeRaw = (body: string) => {
  const { raw } = JSON.parse(body) as { raw: string };
  return atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
};

function spyOnConsole() {
  return [
    vi.spyOn(console, "log").mockImplementation(() => {}),
    vi.spyOn(console, "info").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
    vi.spyOn(console, "error").mockImplementation(() => {}),
    vi.spyOn(console, "debug").mockImplementation(() => {}),
  ];
}

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sendEmail (Gmail API)", () => {
  test("exchanges the refresh token and sends a base64url MIME message", async () => {
    mockFetch
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(sendResponse());

    const consoleSpies = spyOnConsole();
    await sendEmail(
      prodEnv(),
      {
        to: "user@example.com",
        subject: "Your verification code",
        text: "Your verification code is 123456",
      },
      { developmentCode: "123456" },
    );

    expect(consoleSpies.every((spy) => spy.mock.calls.length === 0)).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    const [tokenUrl, tokenInit] = mockFetch.mock.calls[0] as [string, any];
    expect(tokenUrl).toBe("https://oauth2.googleapis.com/token");
    expect(tokenInit.method).toBe("POST");
    expect(tokenInit.body).toContain("grant_type=refresh_token");
    expect(tokenInit.body).toContain("refresh_token=refresh-token-");

    const [sendUrl, sendInit] = mockFetch.mock.calls[1] as [string, any];
    expect(sendUrl).toBe(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    );
    expect(sendInit.headers.Authorization).toBe("Bearer access-token");

    const mime = decodeRaw(sendInit.body);
    expect(mime).toContain("From: Uptime Monitor <me@gmail.com>");
    expect(mime).toContain("To: user@example.com");
    expect(mime).toContain("Subject: Your verification code");
    expect(mime).toContain("Content-Type: text/plain; charset=UTF-8");
    expect(mime).toContain("Your verification code is 123456");
  });

  test("reuses the cached access token for later emails", async () => {
    const env = prodEnv();
    mockFetch
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(sendResponse())
      .mockResolvedValueOnce(sendResponse());

    await sendEmail(env, {
      to: "a@example.com",
      subject: "First",
      text: "first",
    });
    await sendEmail(env, {
      to: "b@example.com",
      subject: "Second",
      text: "second",
    });

    // One token exchange, two sends.
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  test("sends a multipart message when both text and html are supplied", async () => {
    mockFetch
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(sendResponse());

    await sendEmail(prodEnv(), {
      to: "user@example.com",
      subject: "Incident",
      text: "Service is down",
      html: "<p>Service is down</p>",
    });

    const [, sendInit] = mockFetch.mock.calls[1] as [string, any];
    const mime = decodeRaw(sendInit.body);
    expect(mime).toContain("multipart/alternative");
    expect(mime).toContain("Service is down");
    expect(mime).toContain("<p>Service is down</p>");
  });

  test("logs only the code line in the default development transport", async () => {
    const [log, info, warn, error, debug] = spyOnConsole();
    await sendEmail(
      TEST_ENV,
      {
        to: "user@example.com",
        subject: "Private subject",
        text: "Private message with code 123456",
      },
      { developmentCode: "123456" },
    );

    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith(
      "[dev-email] to=user@example.com code=123456",
    );
    expect(JSON.stringify(info.mock.calls)).not.toContain("Private subject");
    expect(JSON.stringify(info.mock.calls)).not.toContain("Private message");
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(debug).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("sends in development when Gmail transport is explicitly selected", async () => {
    const consoleSpies = spyOnConsole();
    mockFetch
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(sendResponse());

    await sendEmail(
      {
        ...prodEnv(),
        NODE_ENV: "development",
        EMAIL_TRANSPORT: "gmail",
      },
      {
        to: "user@example.com",
        subject: "Private subject",
        text: "Private message with code 123456",
      },
      { developmentCode: "123456" },
    );

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(consoleSpies.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  test("fails clearly when Gmail credentials are absent", async () => {
    const env: Bindings = {
      ...TEST_ENV,
      NODE_ENV: "production",
      EMAIL_FROM: "me@gmail.com",
    };

    await expect(
      sendEmail(env, { to: "user@example.com", subject: "Test", text: "hi" }),
    ).rejects.toThrow("Invalid environment configuration");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("maps a rejected token exchange or send to a 502", async () => {
    mockFetch.mockResolvedValueOnce(new Response("", { status: 400 }));
    await expect(
      sendEmail(prodEnv(), {
        to: "user@example.com",
        subject: "Test",
        text: "hi",
      }),
    ).rejects.toMatchObject({ statusCode: 502 });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    mockFetch.mockReset();
    mockFetch
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(new Response("", { status: 403 }));
    await expect(
      sendEmail(prodEnv(), {
        to: "user@example.com",
        subject: "Test",
        text: "hi",
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      message: "Failed to send email",
    });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
