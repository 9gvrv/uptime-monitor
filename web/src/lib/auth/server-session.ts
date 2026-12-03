import { cookies } from "next/headers";
import { ApiError, request } from "@/lib/api/request";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { userSchema, type User } from "@/lib/monitors/schemas";

export async function getServerSessionUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    return await request("/api/v1/auth/me", userSchema, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.statusCode === 401 || error.statusCode === 404)
    ) {
      return null;
    }
    throw error;
  }
}
