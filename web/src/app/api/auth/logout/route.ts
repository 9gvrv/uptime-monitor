import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/route-utils";

function signedOutResponse(request: Request) {
  return clearSessionCookie(
    NextResponse.redirect(new URL("/login", request.url), 303),
  );
}

export async function GET(request: Request) {
  return signedOutResponse(request);
}

export async function POST(request: Request) {
  return signedOutResponse(request);
}
