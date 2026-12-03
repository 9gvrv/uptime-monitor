import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CirclePause,
  Clock3,
  CircleX,
} from "lucide-react";
import type { MonitorStatus } from "@/lib/monitors/schemas";

const statusPresentation = {
  up: { label: "Up", icon: CircleCheck, color: "text-status-up" },
  down: { label: "Down", icon: CircleX, color: "text-status-down" },
  degraded: {
    label: "Degraded",
    icon: CircleAlert,
    color: "text-status-paused",
  },
  paused: { label: "Paused", icon: CirclePause, color: "text-status-paused" },
  pending: {
    label: "Waiting for first check",
    icon: Clock3,
    color: "text-status-pending",
  },
} satisfies Record<MonitorStatus, { label: string; icon: typeof CircleCheck; color: string }>;

export function getStatusLabel(status: MonitorStatus | null) {
  return status ? statusPresentation[status].label : "Status unavailable";
}

export function StatusDot({ status }: { status: MonitorStatus | null }) {
  const presentation = status
    ? statusPresentation[status]
    : {
        label: "Status unavailable",
        icon: CircleHelp,
        color: "text-muted-foreground",
      };
  const Icon = presentation.icon;

  return (
    <span className={`flex size-5 shrink-0 items-center justify-center ${presentation.color}`}>
      <Icon aria-hidden="true" className="size-4" />
      <span className="sr-only">{presentation.label}</span>
    </span>
  );
}
