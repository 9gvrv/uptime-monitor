import { z } from "zod";
import type { LoginInput, SignupInput } from "@/lib/auth/validation";
import { request } from "@/lib/api/request";

const credentialsResultSchema = z.object({
  email: z.email(),
  token: z.string().min(1),
  emailVerified: z.boolean(),
});

const verificationResultSchema = z.object({
  emailVerified: z.literal(true),
});

const emptyResultSchema = z.null();

export type CredentialsResult = z.infer<typeof credentialsResultSchema>;

export function signupWithWorker(
  input: SignupInput,
): Promise<CredentialsResult> {
  return request("/api/v1/auth/signup", credentialsResultSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginWithWorker(
  input: LoginInput,
): Promise<CredentialsResult> {
  return request("/api/v1/auth/login", credentialsResultSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function requestEmailCode(token: string): Promise<null> {
  return request("/api/v1/auth/email/request-code", emptyResultSchema, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function verifyEmailCode(
  token: string,
  code: string,
): Promise<z.infer<typeof verificationResultSchema>> {
  return request("/api/v1/auth/email/verify", verificationResultSchema, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ code }),
  });
}
