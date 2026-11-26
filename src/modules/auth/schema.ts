import { z } from "zod";

export const signupSchema = z
  .object({
    email: z.email().min(3).max(255),
    password: z.string().min(6).max(255),
    confirmPassword: z.string().min(6).max(255),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const signupReturnSchema = z.object({
  email: z.email(),
  token: z.string(),
  emailVerified: z.boolean(),
});

export const loginSchema = z.object({
  email: z.email().min(3).max(255),
  password: z.string().min(6).max(255),
});

export const loginReturnSchema = z.object({
  email: z.email(),
  token: z.string(),
  emailVerified: z.boolean(),
});

export const verifyCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Code must be 6 digits"),
});
