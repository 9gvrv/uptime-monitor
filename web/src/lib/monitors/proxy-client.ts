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

export class ProxyApiError extends Error {
  readonly errors: unknown[];
  readonly statusCode: number;

  constructor(message: string, statusCode: number, errors: unknown[] = []) {
    super(message);
    this.name = "ProxyApiError";
    this.statusCode = statusCode;
    this.errors = errors;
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
    throw new ProxyApiError("Your session has expired.", 401);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ProxyApiError(
      "The API returned an invalid response.",
      response.status,
    );
  }

  const failure = errorEnvelopeSchema.safeParse(body);
  if (failure.success) {
    throw new ProxyApiError(
      failure.data.message,
      response.status,
      failure.data.errors,
    );
  }

  if (!response.ok) {
    throw new ProxyApiError(
      `The request failed with status ${response.status}.`,
      response.status,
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
