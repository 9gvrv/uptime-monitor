import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiUrl } from "@/lib/api/request";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { resolveSessionRedirect } from "@/lib/auth/session-routing";
import { userSchema } from "@/lib/monitors/schemas";

const currentUserResponseSchema = z.object({
  success: z.literal(true),
  data: userSchema,
});

function redirectTo(request: NextRequest, destination: string) {
  return NextResponse.redirect(new URL(destination, request.url));
}

function clearSession(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

function decisionResponse(
  request: NextRequest,
  state: "logged-out" | "unverified" | "verified",
  clearCookie = false,
) {
  const destination = resolveSessionRedirect(
    request.nextUrl.pathname,
    request.nextUrl.searchParams,
    state,
  );
  const response = destination
    ? redirectTo(request, destination)
    : NextResponse.next();
  return clearCookie ? clearSession(response) : response;
}

function unavailableResponse() {
  return NextResponse.json(
    { message: "Could not verify the current session." },
    { status: 503 },
  );
}

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return decisionResponse(request, "logged-out");

  let response: Response;
  try {
    response = await fetch(apiUrl("/api/v1/auth/me"), {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return unavailableResponse();
  }

  if (response.status === 401 || response.status === 404) {
    return decisionResponse(request, "logged-out", true);
  }
  if (!response.ok) return unavailableResponse();

  const payload: unknown = await response.json().catch(() => null);
  const result = currentUserResponseSchema.safeParse(payload);
  if (!result.success) return unavailableResponse();

  return decisionResponse(
    request,
    result.data.data.emailVerified ? "verified" : "unverified",
  );
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/incidents/:path*",
    "/login",
    "/signup",
    "/verify-email",
  ],
};
