import { type Bindings, type Config, getConfig } from "../config.js";
import { ApiError } from "./apiError.js";
import { logger } from "./logger.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

type CachedAccessToken = {
  refreshToken: string;
  token: string;
  expiresAt: number;
};

// An isolate can serve many requests. Access tokens last about an hour, so
// exchange the refresh token only when the cached one is close to expiring.
// Keyed by refresh token so tests/different configs do not share credentials.
let cachedToken: CachedAccessToken | null = null;

function notConfigured(): ApiError {
  return new ApiError({
    statusCode: 500,
    message: "Email service is not configured",
  });
}

function deliveryFailed(): ApiError {
  return new ApiError({ statusCode: 502, message: "Failed to send email" });
}

async function getAccessToken(config: Config): Promise<string> {
  if (
    !config.gmail_client_id ||
    !config.gmail_client_secret ||
    !config.gmail_refresh_token
  ) {
    logger.error("Gmail OAuth credentials are missing");
    throw notConfigured();
  }

  const refreshToken = config.gmail_refresh_token;
  if (
    cachedToken?.refreshToken === refreshToken &&
    cachedToken.expiresAt > Date.now() + 60_000
  ) {
    return cachedToken.token;
  }

  let response: Response;
  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.gmail_client_id,
        client_secret: config.gmail_client_secret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });
  } catch (error) {
    logger.error({ err: error }, "Gmail token request failed");
    throw deliveryFailed();
  }

  if (!response.ok) {
    // A testing OAuth app's refresh token expires after ~7 days; the status
    // in `wrangler tail` is the clue to regenerate it.
    logger.error({ status: response.status }, "Gmail token request rejected");
    throw deliveryFailed();
  }

  let data: { access_token?: unknown; expires_in?: unknown };
  try {
    data = (await response.json()) as typeof data;
  } catch {
    logger.error("Gmail token response was not JSON");
    throw deliveryFailed();
  }

  if (
    typeof data.access_token !== "string" ||
    typeof data.expires_in !== "number"
  ) {
    logger.error("Gmail token response was missing fields");
    throw deliveryFailed();
  }

  cachedToken = {
    refreshToken,
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return data.access_token;
}

/** Header values must not be able to inject extra MIME headers. */
function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ");
}

/** RFC 822 message, base64url-encoded for Gmail's `messages.send` API. */
function encodeRawMessage(message: EmailMessage, from: string): string {
  const headers = [
    `From: ${headerSafe(from)}`,
    `To: ${headerSafe(message.to)}`,
    `Subject: ${headerSafe(message.subject)}`,
    "MIME-Version: 1.0",
  ];

  let body: string;
  if (message.text !== undefined && message.html !== undefined) {
    const boundary = `----uptime-monitor-${crypto.randomUUID()}`;
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    body = [
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "",
      message.text,
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "",
      message.html,
      `--${boundary}--`,
    ].join("\r\n");
  } else {
    const contentType = message.html !== undefined ? "html" : "plain";
    headers.push(`Content-Type: text/${contentType}; charset=UTF-8`);
    body = message.html ?? message.text ?? "";
  }

  const mime = `${headers.join("\r\n")}\r\n\r\n${body}`;
  const bytes = new TextEncoder().encode(mime);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * The one outbound email client for the app — verification codes today,
 * incident notifications later.
 *
 * Outside production nothing is sent: the whole message is logged, including
 * the plain OTP in `text`, so the flow can be exercised locally with
 * `wrangler dev` (or in tests) without Gmail credentials.
 */
export async function sendEmail(
  env: Bindings,
  message: EmailMessage,
): Promise<void> {
  const config = getConfig(env);

  if (config.node_env !== "production") {
    logger.info(
      {
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      },
      "email (not sent: non-production environment)",
    );
    return;
  }

  if (!config.email_from) {
    logger.error("Gmail sender address is missing");
    throw notConfigured();
  }

  const accessToken = await getAccessToken(config);
  const raw = encodeRawMessage(message, config.email_from);

  let response: Response;
  try {
    response = await fetch(SEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    });
  } catch (error) {
    logger.error({ err: error }, "Gmail send request failed");
    throw deliveryFailed();
  }

  // Don't log the response body: it can echo addresses and message details.
  if (!response.ok) {
    logger.error({ status: response.status }, "Gmail rejected email");
    throw deliveryFailed();
  }
}
