import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/public/logout-button";
import { Skeleton } from "@/components/ui/skeleton";
import { SESSION_COOKIE } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your uptime monitoring workspace.",
  robots: { index: false, follow: false },
};

async function DashboardContent() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");

  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Dashboard coming next
          <span className="text-primary">.</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Your monitoring workspace will appear here.
        </p>
      </div>
      <LogoutButton />
    </header>
  );
}

function DashboardFallback() {
  return (
    <div aria-label="Loading dashboard" className="flex flex-col gap-3" role="status">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-72" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="min-h-screen px-4 py-12 lg:px-6">
      <div className="flex w-full flex-col gap-6">
        <Suspense fallback={<DashboardFallback />}>
          <DashboardContent />
        </Suspense>
      </div>
    </main>
  );
}
