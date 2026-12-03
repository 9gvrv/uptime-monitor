import { z } from "zod";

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

export class ApiError extends Error {
  readonly errors: unknown[];
  readonly statusCode: number;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    errors: unknown[] = [],
    statusCode = 500,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.errors = errors;
    this.statusCode = statusCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseRetryAfterSeconds(
  value: string | null,
  now = Date.now(),
): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? Math.max(0, Math.ceil((timestamp - now) / 1000))
    : undefined;
}

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787"
).replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function request<T>(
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
    response = await fetch(apiUrl(path), {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch (error) {
    const timedOut =
      error instanceof DOMException && error.name === "TimeoutError";
    throw new ApiError(
      timedOut
        ? "The request timed out. Please try again."
        : "Could not reach the API service. It may be unavailable.",
      [],
      0,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      "The API returned an invalid response.",
      [],
      response.status,
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }

  const failure = errorEnvelopeSchema.safeParse(body);
  if (failure.success) {
    throw new ApiError(
      failure.data.message,
      failure.data.errors,
      response.status,
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }

  if (!response.ok) {
    throw new ApiError(
      `The request failed with status ${response.status}.`,
      [],
      response.status,
      parseRetryAfterSeconds(response.headers.get("Retry-After")),
    );
  }

  const envelope = successEnvelopeSchema.safeParse(body);
  if (!envelope.success) {
    throw new ApiError("The API response did not match its contract.", [], response.status);
  }

  const parsedData = dataSchema.safeParse(envelope.data.data);
  if (!parsedData.success) {
    throw new ApiError("The API returned unexpected data.", [], response.status);
  }

  return parsedData.data;
}
