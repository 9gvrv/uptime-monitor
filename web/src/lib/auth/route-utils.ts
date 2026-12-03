import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requestEmailCode } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/request";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/auth/session";
import type { z } from "zod";

export function validationErrorResponse(error: z.ZodError): NextResponse {
  return NextResponse.json(
    {
      success: false,
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.map(String).join("."),
        message: issue.message,
      })),
    },
    { status: 400 },
  );
}

export function authErrorResponse(
  error: unknown,
  fallbackMessage = "The request could not be completed.",
): NextResponse {
  if (error instanceof ApiError) {
    const status = error.statusCode >= 400 ? error.statusCode : 500;
    return NextResponse.json(
      { success: false, message: error.message, errors: error.errors },
      { status },
    );
  }

  return NextResponse.json(
    { success: false, message: fallbackMessage, errors: [] },
    { status: 500 },
  );
}

export function authSuccessResponse<T>(data: T): NextResponse {
  return NextResponse.json({ success: true, data });
}

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
): NextResponse {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function requestCodeQuietly(token: string): Promise<boolean> {
  try {
    await requestEmailCode(token);
    return true;
  } catch {
    return false;
  }
}
