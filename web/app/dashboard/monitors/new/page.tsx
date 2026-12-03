import type { Metadata } from "next";
import { NewMonitorForm } from "@/components/new-monitor-form";

export const metadata: Metadata = {
  title: "Add a monitor",
  description: "Add a public URL to monitor with Uptime Monitor.",
};

export default function NewMonitorPage() {
  return <NewMonitorForm />;
}
