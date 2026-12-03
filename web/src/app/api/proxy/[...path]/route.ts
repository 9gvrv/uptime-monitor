import { NextResponse } from "next/server";
import { apiUrl } from "@/lib/api/request";
import {
  clearSessionCookie,
  getSessionToken,
} from "@/lib/auth/route-utils";

const allowedPath =
  /^(?:monitors(?:\/\d+(?:\/(?:summary|checks|certificate|check))?)?|groups(?:\/\d+)?|auth\/me)$/;
const allowedMethods = new Set(["GET", "POST", "PUT", "DELETE"]);
const allowedQueryKeys = new Set([
  "page",
  "limit",
  "status",
  "from",
  "to",
]);

type RouteContext = { params: Promise<{ path: string[] }> };

async function handleProxy(request: Request, context: RouteContext) {
  const { path: segments } = await context.params;
  const path = segments.join("/");

  if (!allowedPath.test(path) || !allowedMethods.has(request.method)) {
    return NextResponse.json(
      {
        success: false,
        message: "This API path is not available through the web app.",
        errors: [],
        data: null,
      },
      { status: 404 },
    );
  }

  const token = await getSessionToken();
  if (!token) {
    return clearSessionCookie(
      NextResponse.redirect(new URL("/login", request.url), 303),
    );
  }

  const incomingUrl = new URL(request.url);
  const forwardedQuery = new URLSearchParams();
  for (const [key, value] of incomingUrl.searchParams) {
    if (allowedQueryKeys.has(key)) forwardedQuery.append(key, value);
  }

  const workerPath = `/api/v1/${path}${
    forwardedQuery.size > 0 ? `?${forwardedQuery.toString()}` : ""
  }`;
  const headers = new Headers({
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  });
  const contentType = request.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);

  let upstream: Response;
  try {
    upstream = await fetch(apiUrl(workerPath), {
      method: request.method,
      headers,
      ...(request.method === "POST" || request.method === "PUT"
        ? { body: await request.arrayBuffer() }
        : {}),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Could not reach the API service.",
        errors: [],
        data: null,
      },
      { status: 502 },
    );
  }

  if (upstream.status === 401) {
    return clearSessionCookie(
      NextResponse.redirect(new URL("/login", request.url), 303),
    );
  }

  const responseHeaders = new Headers({
    "Cache-Control": "no-store",
  });
  const responseType = upstream.headers.get("Content-Type");
  if (responseType) responseHeaders.set("Content-Type", responseType);
  const retryAfter = upstream.headers.get("Retry-After");
  if (retryAfter) responseHeaders.set("Retry-After", retryAfter);

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const DELETE = handleProxy;
