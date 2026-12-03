import { verifyEmailCode } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/request";
import { verifyCodeSchema } from "@/lib/auth/validation";
import {
  authErrorResponse,
  authSuccessResponse,
  getSessionToken,
  validationErrorResponse,
} from "@/lib/auth/route-utils";

export async function POST(request: Request) {
  const token = await getSessionToken();
  if (!token) {
    return authErrorResponse(
      new ApiError("Authentication required.", [], 401),
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = verifyCodeSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const result = await verifyEmailCode(token, parsed.data.code);
    return authSuccessResponse(result);
  } catch (error) {
    return authErrorResponse(error, "Could not verify your email.");
  }
}
