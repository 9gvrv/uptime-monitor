import {
  authSuccessResponse,
  clearSessionCookie,
} from "@/lib/auth/route-utils";

export async function POST() {
  return clearSessionCookie(authSuccessResponse({ signedOut: true }));
}
