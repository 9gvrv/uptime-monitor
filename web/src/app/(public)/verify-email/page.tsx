import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyEmailForm } from "@/components/public/verify-email-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Verify your email address to finish setting up your account.",
  robots: { index: false, follow: false },
};

type VerifyEmailPageProps = {
  searchParams: Promise<{ send?: string | string[] }>;
};

async function VerifyEmailContent({
  searchParams,
}: VerifyEmailPageProps) {
  const query = await searchParams;
  return <VerifyEmailForm codeRequestFailed={query.send === "failed"} />;
}

function VerifyEmailFallback() {
  return (
    <div
      aria-label="Loading verification form"
      className="flex min-h-96 flex-col gap-4 rounded-xl border border-border bg-card p-5"
      role="status"
    >
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="mt-4 h-8 w-56" />
      <Skeleton className="mt-4 h-9 w-full" />
    </div>
  );
}

export default function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  return (
    <section className="px-4 py-12 lg:px-6">
      <div className="mx-auto w-full max-w-sm">
        <Suspense fallback={<VerifyEmailFallback />}>
          <VerifyEmailContent searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
