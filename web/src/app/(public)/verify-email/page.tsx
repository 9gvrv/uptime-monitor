import type { Metadata } from "next";
import { VerifyEmailForm } from "@/components/public/verify-email-form";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Verify your email address to finish setting up your account.",
  robots: { index: false, follow: false },
};

type VerifyEmailPageProps = {
  searchParams: Promise<{ send?: string | string[] }>;
};

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  const query = await searchParams;
  const codeRequestFailed = query.send === "failed";

  return (
    <section className="px-4 py-12 lg:px-6">
      <div className="mx-auto w-full max-w-sm">
        <VerifyEmailForm codeRequestFailed={codeRequestFailed} />
      </div>
    </section>
  );
}
