"use client";

import { type PointerEvent, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CheckHistoryItem, CheckStatus } from "@/lib/monitors/schemas";
import { formatCheckTime } from "@/lib/monitors/time";

const statusColors: Record<CheckStatus, string> = {
  up: "bg-status-up",
  down: "bg-status-down",
  degraded: "bg-status-paused",
};

function getAccessibleSummary(checks: CheckHistoryItem[]) {
  const counts = { up: 0, down: 0, degraded: 0 };
  for (const check of checks) counts[check.status] += 1;

  if (checks.length === 0) return "No checks yet";
  const label =
    checks.length === 1 ? "Last check" : `Last ${checks.length} checks`;
  return `${label}: ${counts.up} up, ${counts.down} down, ${counts.degraded} degraded`;
}

export function UptimeBar({ checks }: { checks: CheckHistoryItem[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chronological = checks.slice(0, 30).reverse();
  const slots: (CheckHistoryItem | null)[] = [
    ...Array.from(
      { length: Math.max(0, 30 - chronological.length) },
      () => null,
    ),
    ...chronological,
  ];
  const hoveredCheck = hoveredIndex === null ? null : slots[hoveredIndex];

  function updateHoveredIndex(event: PointerEvent<HTMLDivElement>) {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-check-index]",
    );
    const index = target?.dataset.checkIndex;
    setHoveredIndex(index === undefined ? null : Number(index));
  }

  return (
    <Tooltip
      onOpenChange={(open) => {
        if (!open) setHoveredIndex(null);
      }}
      open={hoveredIndex !== null}
    >
      <TooltipTrigger asChild>
        <div
          aria-label={getAccessibleSummary(checks)}
          className="flex h-7 items-center gap-px outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          onPointerLeave={() => setHoveredIndex(null)}
          onPointerMove={updateHoveredIndex}
          role="img"
        >
          {slots.map((check, index) => (
            <span
              aria-hidden="true"
              className={`h-5 w-[3px] rounded-full ${check ? statusColors[check.status] : "bg-muted"}`}
              data-check-index={index}
              key={check?.id ?? `empty-${index}`}
            />
          ))}
        </div>
      </TooltipTrigger>
      <TooltipContent className="flex flex-col items-start gap-1" side="top">
        {hoveredCheck ? (
          <>
            <span className="font-medium capitalize">
              {hoveredCheck.status}
            </span>
            <span>{formatCheckTime(hoveredCheck.checkedAt)}</span>
            <span>
              {hoveredCheck.statusCode === null
                ? ""
                : `HTTP ${hoveredCheck.statusCode} · `}
              {hoveredCheck.totalMs} ms
            </span>
            {hoveredCheck.errorMessage && (
              <span className="max-w-56 text-wrap">
                {hoveredCheck.errorMessage}
              </span>
            )}
          </>
        ) : checks.length === 0 ? (
          <span>No checks yet</span>
        ) : (
          <span>No check in this slot</span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
