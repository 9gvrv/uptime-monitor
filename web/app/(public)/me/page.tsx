import type { Metadata } from "next";
import { MeView } from "@/components/me-view";

export const metadata: Metadata = {
  title: "Your account",
  description: "Your Uptime Monitor account details.",
};

export default function MePage() {
  return <MeView />;
}
