import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s | Uptime Monitor",
  },
  description: "Your monitors and their latest check results.",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
