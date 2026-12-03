import { requestEmailCode } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/request";
import {
  authErrorResponse,
  authSuccessResponse,
  getSessionToken,
} from "@/lib/auth/route-utils";

export async function POST() {
  const token = await getSessionToken();
  if (!token) {
    return authErrorResponse(
      new ApiError("Authentication required.", [], 401),
    );
  }

  try {
    await requestEmailCode(token);
    return authSuccessResponse({ requested: true });
  } catch (error) {
    return authErrorResponse(error, "Could not request a new code.");
  }
}
