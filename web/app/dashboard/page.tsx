import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard";

export const metadata: Metadata = {
  title: "Monitors",
  description: "Your monitors and their latest check results.",
};

export default function DashboardPage() {
  return <Dashboard />;
}
