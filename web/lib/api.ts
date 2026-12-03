/**
 * Typed browser client for the Worker API.
 *
 * The Worker wraps every reply in `{ success, message, errors, data }`. This
 * module unwraps that envelope, keeps HTTP status codes on errors, and parses
 * Zod validation issues into field-level messages for forms.
 */

import type { CreateMonitorInput, Monitor, MonitorSummary } from "@/lib/types";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8787/api/v1"
).replace(/\/+$/, "");

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  errors?: unknown[];
  data: T | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errors: unknown[];

  constructor(status: number, message: string, errors: unknown[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export interface CheckResult {
  url: string;
  checkedAt: string;
  status: "up" | "down" | "degraded";
  isUp: boolean;
  statusCode: number | null;
  finalUrl: string | null;
  redirectCount: number;
  timings: {
    ttfbMs: number | null;
    totalMs: number;
  };
  error: { type: string; message: string } | null;
}

export interface Session {
  email: string;
  token: string;
  emailVerified: boolean;
}

export interface CurrentUser {
  id: number;
  email: string;
  createdAt: string | null;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
  token?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, token } = options;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError(
      0,
      `Could not reach the API at ${API_BASE_URL}. Check that the Worker is running.`,
    );
  }

  let envelope: ApiEnvelope<T> | null = null;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    // A proxy or the dev server can return HTML instead of JSON.
  }

  if (!response.ok || !envelope?.success || envelope.data == null) {
    const fallback =
      response.status === 429
        ? "Rate limit exceeded"
        : response.status === 0
          ? "Request failed"
          : `Request failed (${response.status})`;
    throw new ApiError(
      response.status,
      envelope?.message ?? fallback,
      envelope?.errors ?? [],
    );
  }

  return envelope.data;
}

/** Run a single, unauthenticated health check. Nothing is persisted. */
export function checkUrl(url: string): Promise<CheckResult> {
  return request<CheckResult>("/monitors/check/try", {
    method: "POST",
    body: { url },
  });
}

export function signUp(input: {
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<Session> {
  return request<Session>("/auth/signup", { method: "POST", body: input });
}

export function logIn(input: {
  email: string;
  password: string;
}): Promise<Session> {
  return request<Session>("/auth/login", { method: "POST", body: input });
}

export function fetchCurrentUser(token: string): Promise<CurrentUser> {
  return request<CurrentUser>("/auth/me", { token });
}

export function listMonitors(token: string): Promise<Monitor[]> {
  return request<Monitor[]>("/monitors", { token });
}

export function createMonitor(
  token: string,
  input: CreateMonitorInput,
): Promise<Monitor> {
  return request<Monitor>("/monitors", { method: "POST", body: input, token });
}

export function getMonitorSummary(
  token: string,
  id: number,
): Promise<MonitorSummary> {
  return request<MonitorSummary>(`/monitors/${id}/summary`, { token });
}

export function isUnauthorized(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 401;
}

export function isEmailUnverified(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 403;
}

export interface ParsedFieldErrors {
  fields: Record<string, string>;
  general: string[];
}

function addIssue(issue: unknown, result: ParsedFieldErrors, depth: number): void {
  if (depth > 4) return;

  if (typeof issue === "string") {
    if (issue.trim()) result.general.push(issue);
    return;
  }
  if (!issue || typeof issue !== "object") return;

  const value = issue as Record<string, unknown>;
  const nested = value.issues;
  if (Array.isArray(nested)) {
    for (const item of nested) addIssue(item, result, depth + 1);
    return;
  }

  // Hono serializes a thrown ZodError as { name, message }, where message is
  // a JSON string of the issue array. Recover the field paths from it.
  if (typeof value.message === "string" && value.message.trim().startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(value.message);
      if (Array.isArray(parsed)) {
        for (const item of parsed) addIssue(item, result, depth + 1);
        return;
      }
    } catch {
      // Not JSON after all; fall through to the plain message.
    }
  }

  if (typeof value.message !== "string" || !value.message.trim()) return;
  const path = Array.isArray(value.path) ? value.path : [];
  const field = typeof path[0] === "string" ? path[0] : undefined;
  if (field) {
    result.fields[field] ??= value.message;
  } else {
    result.general.push(value.message);
  }
}

/**
 * Normalize the Worker's `errors` array into field errors and general errors.
 * Unknown shapes are kept as general messages rather than dropped.
 */
export function parseFieldErrors(errors: unknown[]): ParsedFieldErrors {
  const result: ParsedFieldErrors = { fields: {}, general: [] };
  for (const error of errors) addIssue(error, result, 0);
  return result;
}

/**
 * POST /monitors puts its Zod issues in `message` instead of `errors`.
 * Read both places so the form can still mark the offending fields.
 */
export function parseApiError(error: ApiError): ParsedFieldErrors {
  const parsed = parseFieldErrors(error.errors);
  const message = error.message.trim();
  if (message.startsWith("[")) {
    try {
      const issues: unknown = JSON.parse(message);
      if (Array.isArray(issues)) {
        const fromMessage = parseFieldErrors(issues);
        for (const [field, text] of Object.entries(fromMessage.fields)) {
          parsed.fields[field] ??= text;
        }
        parsed.general.push(...fromMessage.general);
      }
    } catch {
      // Keep the plain server message when it is not JSON.
    }
  }
  return parsed;
}
