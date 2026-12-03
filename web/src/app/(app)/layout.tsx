import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { DashboardQueryProvider } from "@/components/dashboard/query-provider";
import { getServerSessionUser } from "@/lib/auth/server-session";

export const instant = false;

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getServerSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect("/verify-email");

  return (
    <DashboardQueryProvider>
      <AppShell initialUser={user}>{children}</AppShell>
    </DashboardQueryProvider>
  );
}
