import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Uptime Monitor account with your email and password.",
};

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
