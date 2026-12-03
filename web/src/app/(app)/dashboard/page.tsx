import type { Metadata } from "next";
import { Suspense } from "react";
import {
  DashboardLoadingState,
  MonitoringDashboard,
} from "@/components/dashboard/monitoring-dashboard";

export const metadata: Metadata = {
  title: "Monitoring",
  description: "Monitor your websites and review their recent uptime.",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoadingState />}>
      <MonitoringDashboard />
    </Suspense>
  );
}
