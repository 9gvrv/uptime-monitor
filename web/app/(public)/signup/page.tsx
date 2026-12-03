import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Sign up for Uptime Monitor to get an account and see your profile.",
};

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}
