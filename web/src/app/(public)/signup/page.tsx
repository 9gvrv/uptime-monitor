import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthRoute } from "@/components/public/auth-route";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create an account to monitor your websites.",
  robots: { index: false, follow: false },
};

type SignupPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default function SignupPage({ searchParams }: SignupPageProps) {
  return (
    <section className="px-4 py-12 lg:px-6">
      <div className="mx-auto w-full max-w-sm">
        <Suspense
          fallback={
            <div className="flex min-h-80 flex-col gap-4 rounded-xl border border-border bg-card p-5" role="status">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          }
        >
          <AuthRoute mode="signup" searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
