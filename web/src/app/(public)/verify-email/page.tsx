import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { VerifyEmailForm } from "@/components/public/verify-email-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getServerSessionUser } from "@/lib/auth/server-session";
import {
  maskEmailAddress,
  resolveSessionRedirect,
  safeInternalPath,
} from "@/lib/auth/session-routing";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Verify your email address to finish setting up your account.",
  robots: { index: false, follow: false },
};

type VerifyEmailPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

async function VerifyEmailContent({
  searchParams,
}: VerifyEmailPageProps) {
  const [query, user] = await Promise.all([
    searchParams,
    getServerSessionUser(),
  ]);
  if (!user) redirect("/login");

  const nextValue = typeof query.next === "string" ? query.next : null;
  const nextPath = safeInternalPath(nextValue);
  const params = new URLSearchParams();
  if (nextValue) params.set("next", nextValue);
  const redirectPath = resolveSessionRedirect(
    "/verify-email",
    params,
    user.emailVerified ? "verified" : "unverified",
  );
  if (redirectPath) redirect(redirectPath);

  return (
    <VerifyEmailForm
      email={maskEmailAddress(user.email)}
      nextPath={nextPath}
      showDevelopmentNotice={process.env.NODE_ENV !== "production"}
      userId={user.id}
    />
  );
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
      <div className="mx-auto w-full max-w-md">
        <Suspense fallback={<VerifyEmailFallback />}>
          <VerifyEmailContent searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
