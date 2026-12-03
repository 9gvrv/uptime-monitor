import {
  Activity,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CirclePause,
  CircleX,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  DashboardData,
  MonitorDashboardItem,
} from "@/lib/monitors/schemas";
import { formatRelativeTime } from "@/lib/monitors/time";

const ringCircumference = 2 * Math.PI * 18;

function getCounts(monitors: MonitorDashboardItem[]) {
  return monitors.reduce(
    (counts, item) => {
      if (item.status === "down") counts.down += 1;
      else if (item.status === "up" || item.status === "degraded") {
        counts.up += 1;
        if (item.status === "degraded") counts.degraded += 1;
      } else if (item.status === "paused") counts.paused += 1;
      else counts.pending += 1;
      return counts;
    },
    { down: 0, up: 0, paused: 0, pending: 0, degraded: 0 },
  );
}

function StatusRing({ data }: { data: DashboardData }) {
  const counts = getCounts(data.monitors);
  const total = data.monitors.length;
  const segments = [
    { value: counts.up, color: "stroke-status-up" },
    { value: counts.down, color: "stroke-status-down" },
    { value: counts.paused, color: "stroke-status-paused" },
    { value: counts.pending, color: "stroke-status-pending" },
  ];
  let offset = 0;
  const Icon =
    counts.down > 0
      ? CircleX
      : total > 0 && counts.up === total
        ? CircleCheck
        : counts.paused > 0 && counts.up === 0 && counts.pending === 0
          ? CirclePause
          : total === 0
            ? CircleHelp
            : Activity;
  const iconColor =
    counts.down > 0
      ? "text-status-down"
      : total > 0 && counts.up === total
        ? "text-status-up"
        : counts.paused > 0 && counts.up === 0
          ? "text-status-paused"
          : "text-muted-foreground";

  return (
    <div className="flex items-center gap-4">
      <div className="relative size-18 shrink-0" role="img">
        <svg
          aria-hidden="true"
          className="size-full -rotate-90"
          viewBox="0 0 44 44"
        >
          <circle
            className="stroke-muted"
            cx="22"
            cy="22"
            fill="none"
            r="18"
            strokeWidth="5"
          />
          {total > 0 &&
            segments.map((segment, index) => {
              const length = (segment.value / total) * ringCircumference;
              const visibleLength = Math.max(0, length - 1.5);
              const strokeOffset = offset;
              offset += length;
              return segment.value > 0 ? (
                <circle
                  className={segment.color}
                  cx="22"
                  cy="22"
                  fill="none"
                  key={`${segment.color}-${index}`}
                  r="18"
                  strokeDasharray={`${visibleLength} ${ringCircumference - visibleLength}`}
                  strokeDashoffset={-strokeOffset}
                  strokeWidth="5"
                />
              ) : null;
            })}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Icon aria-hidden="true" className={`size-5 ${iconColor}`} />
        </div>
      </div>
      <p className="sr-only">
        {counts.down} down, {counts.up} up including {counts.degraded} degraded,
        {" "}
        {counts.paused} paused, {counts.pending} waiting or unavailable.
      </p>
      <div className="min-w-0">
        <p className="text-2xl font-semibold tracking-tight tabular-nums">
          {total}
        </p>
        <p className="text-xs text-muted-foreground">
          {total === 1 ? "monitor tracked" : "monitors tracked"}
        </p>
      </div>
    </div>
  );
}

function CurrentStatusCard({ data }: { data: DashboardData }) {
  const counts = getCounts(data.monitors);

  return (
    <Card className="gap-4 p-5">
      <h2 className="text-base font-medium">Current status</h2>
      <StatusRing data={data} />
      <div className="grid grid-cols-3 gap-2 border-t border-border pt-4">
        {[
          { label: "Down", count: counts.down, color: "text-status-down" },
          { label: "Up", count: counts.up, color: "text-status-up" },
          { label: "Paused", count: counts.paused, color: "text-status-paused" },
        ].map((entry) => (
          <div className="flex flex-col gap-1" key={entry.label}>
            <span className="text-xs text-muted-foreground">{entry.label}</span>
            <span className={`font-mono text-lg tabular-nums ${entry.color}`}>
              {entry.count}
            </span>
          </div>
        ))}
      </div>
      {counts.degraded > 0 && (
        <p className="flex items-center gap-2 text-xs text-status-paused">
          <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
          {counts.degraded} degraded {counts.degraded === 1 ? "monitor" : "monitors"} count as up.
        </p>
      )}
    </Card>
  );
}

function average(values: (number | null)[]) {
  const available = values.filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
  if (available.length === 0) return null;
  return available.reduce((sum, value) => sum + value, 0) / available.length;
}

function LastDayCard({
  data,
  updatedLabel,
}: {
  data: DashboardData;
  updatedLabel: string;
}) {
  const uptime = average(data.monitors.map((item) => item.uptime24h));
  const response = average(
    data.monitors.map((item) => item.averageResponseMs),
  );

  return (
    <Card className="gap-4 p-5">
      <h2 className="text-base font-medium">Last 24 hours</h2>
      <div className="flex flex-col gap-4">
        <div>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {uptime === null ? "—" : `${uptime.toFixed(2)}%`}
          </p>
          <p className="text-xs text-muted-foreground">Average uptime</p>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="font-mono text-base tabular-nums">
              {response === null ? "—" : `${Math.round(response)} ms`}
            </p>
            <p className="text-xs text-muted-foreground">Average response</p>
          </div>
          <span className="text-right text-xs text-muted-foreground">
            {updatedLabel}
          </span>
        </div>
      </div>
    </Card>
  );
}

function certificateLabel(item: MonitorDashboardItem) {
  const certificate = item.certificate;
  if (!certificate) return "";
  if (certificate.status === "invalid") return "Invalid";
  if (certificate.status === "error") return "Check error";
  return certificate.daysRemaining !== null && certificate.daysRemaining < 0
    ? "Expired"
    : "Expiring";
}

function CertificateCard({ data }: { data: DashboardData }) {
  const certificates = data.monitors.filter((item) => item.certificate);
  const expiring = certificates
    .filter((item) => item.certificate?.expiringSoon)
    .sort(
      (left, right) =>
        (left.certificate?.daysRemaining ?? Number.POSITIVE_INFINITY) -
        (right.certificate?.daysRemaining ?? Number.POSITIVE_INFINITY),
    );

  return (
    <Card className="gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-medium">Certificates</h2>
        {certificates.length > 0 && (
          <Badge variant={expiring.length > 0 ? "status-paused" : "secondary"}>
            {expiring.length} within 30 days
          </Badge>
        )}
      </div>
      {certificates.length === 0 ? (
        <p className="text-sm text-muted-foreground">No certificate data yet.</p>
      ) : expiring.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No certificates expiring within 30 days.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {expiring.slice(0, 3).map((item) => {
            const certificate = item.certificate;
            if (!certificate) return null;
            const days = certificate.daysRemaining;
            const daysLabel =
              days === null
                ? "Expiry date unavailable"
                : days < 0
                  ? `Expired ${Math.abs(days)} days ago`
                  : `${days} days remaining`;
            const variant =
              certificate.status === "invalid"
                ? "status-down"
                : certificate.status === "error"
                  ? "secondary"
                  : "status-paused";

            return (
              <li
                className="flex items-center justify-between gap-3"
                key={item.monitor.id}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {item.monitor.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{daysLabel}</p>
                  <p className="text-xs text-muted-foreground">
                    Checked {formatRelativeTime(certificate.checkedAt)}
                  </p>
                </div>
                <Badge className="shrink-0" variant={variant}>
                  <ShieldAlert aria-hidden="true" />
                  {certificateLabel(item)}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function SummaryRail({
  data,
  updatedLabel,
}: {
  data: DashboardData;
  updatedLabel: string;
}) {
  return (
    <aside aria-label="Monitoring summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:sticky xl:top-4 xl:grid-cols-1">
      <CurrentStatusCard data={data} />
      <LastDayCard data={data} updatedLabel={updatedLabel} />
      <CertificateCard data={data} />
    </aside>
  );
}

export function SummaryRailSkeleton() {
  return (
    <aside
      aria-label="Loading monitoring summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:sticky xl:top-4 xl:grid-cols-1"
      role="status"
    >
      {[0, 1, 2].map((item) => (
        <Card className="gap-5 p-5" key={item}>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-8 w-full" />
        </Card>
      ))}
    </aside>
  );
}
