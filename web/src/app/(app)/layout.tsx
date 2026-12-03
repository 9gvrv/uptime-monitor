import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { DashboardQueryProvider } from "@/components/dashboard/query-provider";
import { SESSION_COOKIE } from "@/lib/auth/session";

export const instant = false;

export default async function AppLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");

  return (
    <DashboardQueryProvider>
      <AppShell>{children}</AppShell>
    </DashboardQueryProvider>
  );
}
