import type { Metadata } from "next";
import { AuthCard } from "@/components/public/auth-card";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create an account to monitor your websites.",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <section className="px-4 py-12 lg:px-6">
      <div className="mx-auto w-full max-w-sm">
        <AuthCard mode="signup" />
      </div>
    </section>
  );
}
