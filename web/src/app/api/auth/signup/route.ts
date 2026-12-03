
import { signupWithWorker } from "@/lib/api/auth";
import { signupSchema } from "@/lib/auth/validation";
import {
  authErrorResponse,
  authSuccessResponse,
  setSessionCookie,
  validationErrorResponse,
} from "@/lib/auth/route-utils";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const account = await signupWithWorker(parsed.data);
    const response = authSuccessResponse({
      email: account.email,
      emailVerified: account.emailVerified,
    });
    return setSessionCookie(response, account.token);
  } catch (error) {
    return authErrorResponse(error, "Could not create your account.");
  }
}
