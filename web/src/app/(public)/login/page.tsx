import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthRoute } from "@/components/public/auth-route";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to manage your uptime monitors.",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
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
          <AuthRoute mode="login" searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
