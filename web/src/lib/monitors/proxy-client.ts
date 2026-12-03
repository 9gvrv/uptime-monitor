import { z } from "zod";
import { parseRetryAfterSeconds } from "@/lib/api/request";

const successEnvelopeSchema = z.object({
  success: z.literal(true),
  statusCode: z.number().int(),
  message: z.string(),
  data: z.unknown(),
});

const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  errors: z.array(z.unknown()).default([]),
  data: z.null(),
});

export type ProxyApiErrorCode =
  | "API_ERROR"
  | "EMAIL_NOT_VERIFIED"
  | "SESSION_EXPIRED";

export class ProxyApiError extends Error {
  readonly errors: unknown[];
  readonly statusCode: number;
  readonly code: ProxyApiErrorCode;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    statusCode: number,
    errors: unknown[] = [],
    code: ProxyApiErrorCode = "API_ERROR",
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ProxyApiError";
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function proxyRequest<T>(
  path: string,
  dataSchema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`/api/proxy${path.startsWith("/") ? path : `/${path}`}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new ProxyApiError("Could not reach the API service.", 0);
  }

  if (response.redirected) {
    if (typeof window !== "undefined") {
      window.location.assign(response.url);
    }
    throw new ProxyApiError(
      "Your session has expired.",
      401,
      [],
      "SESSION_EXPIRED",
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ProxyApiError(
      "The API returned an invalid response.",
      response.status,
      [],
      "API_ERROR",
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }

  const failure = errorEnvelopeSchema.safeParse(body);
  if (response.status === 403) {
    if (typeof window !== "undefined") {
      window.location.assign(
        new URL("/verify-email", window.location.origin).href,
      );
    }
    throw new ProxyApiError(
      failure.success ? failure.data.message : "Email not verified",
      response.status,
      failure.success ? failure.data.errors : [],
      "EMAIL_NOT_VERIFIED",
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }
  if (failure.success) {
    throw new ProxyApiError(
      failure.data.message,
      response.status,
      failure.data.errors,
      "API_ERROR",
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }

  if (!response.ok) {
    throw new ProxyApiError(
      `The request failed with status ${response.status}.`,
      response.status,
      [],
      "API_ERROR",
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }

  const envelope = successEnvelopeSchema.safeParse(body);
  if (!envelope.success) {
    throw new ProxyApiError(
      "The API response did not match its contract.",
      response.status,
    );
  }

  const parsedData = dataSchema.safeParse(envelope.data.data);
  if (!parsedData.success) {
    throw new ProxyApiError(
      "The API returned unexpected data.",
      response.status,
    );
  }

  return parsedData.data;
}
