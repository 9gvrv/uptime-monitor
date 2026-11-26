import { type Bindings, getConfig } from "../config.js";
import { ApiError } from "./apiError.js";
import { logger } from "./logger.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

/**
 * The one outbound email client for the app — verification codes today,
 * incident notifications later.
 *
 * Outside production nothing is sent: the whole message is logged, including
 * the plain OTP in `text`, so the flow can be exercised locally with
 * `wrangler dev` (or in tests) without a Resend account.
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

  if (!config.resend_api_key || !config.email_from) {
    logger.error("Resend credentials are missing");
    throw new ApiError({
      statusCode: 500,
      message: "Email service is not configured",
    });
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resend_api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.email_from,
        to: message.to,
        subject: message.subject,
        ...(message.text !== undefined && { text: message.text }),
        ...(message.html !== undefined && { html: message.html }),
      }),
    });
  } catch (error) {
    logger.error({ err: error }, "Resend request failed");
    throw new ApiError({ statusCode: 502, message: "Failed to send email" });
  }

  // Don't log the response body: it can echo addresses and provider details.
  if (!response.ok) {
    logger.error({ status: response.status }, "Resend rejected email");
    throw new ApiError({ statusCode: 502, message: "Failed to send email" });
  }
}
