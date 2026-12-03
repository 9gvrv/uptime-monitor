import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const isDashboard =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isIncidents =
    pathname === "/incidents" || pathname.startsWith("/incidents/");
  const isVerification = pathname === "/verify-email";
  const isAuthPage = pathname === "/login" || pathname === "/signup";

  if ((isDashboard || isIncidents || isVerification) && !hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAuthPage && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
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
