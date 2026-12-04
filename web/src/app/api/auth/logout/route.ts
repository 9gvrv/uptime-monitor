import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/route-utils";

function signedOutResponse(request: Request) {
  return clearSessionCookie(
    NextResponse.redirect(new URL("/login", request.url), 303),
  );
}

// POST only on purpose. A GET logout can be triggered by link prefetching
// (Next.js prefetches <Link> targets in the viewport), which would clear the
// session in the background. That broke email verification: the verify page
// linked to /api/auth/logout, the prefetch cleared the cookie, and the OTP
// request then failed with 401 before the user submitted the code.
export async function POST(request: Request) {
  return signedOutResponse(request);
}
