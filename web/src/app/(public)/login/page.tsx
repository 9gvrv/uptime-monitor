import type { Metadata } from "next";
import { AuthCard } from "@/components/public/auth-card";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to manage your uptime monitors.",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <section className="px-4 py-12 lg:px-6">
      <div className="mx-auto w-full max-w-sm">
        <AuthCard mode="login" />
      </div>
    </section>
  );
}
