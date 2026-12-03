import type { Monitor, MonitorSummary } from "@/lib/types";

function formatInterval(seconds: number): string {
  if (seconds >= 3600) {
    const hours = seconds / 3600;
    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
  }
  if (seconds >= 60) return `${Math.round(seconds / 60)} min`;
  return `${seconds} s`;
}

function formatCheckedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

const statusLabels = {
  up: "Up",
  degraded: "Degraded",
  down: "Down",
} as const;

export function MonitorRow({
  monitor,
  summary,
}: {
  monitor: Monitor;
  summary?: MonitorSummary;
}) {
  const lastCheck = summary?.lastHealthCheckInfo ?? null;
  const uptime =
    summary?.uptimePercentage == null
      ? "—"
      : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(summary.uptimePercentage)}%`;

  return (
    <div className="monitor-row">
      <div className="monitor-primary">
        <div className="monitor-name">{monitor.name}</div>
        <span className="monitor-url mono">{monitor.url}</span>
        <div className="monitor-meta">
          <span>Every {formatInterval(monitor.intervalSeconds)}</span>
          <span>{monitor.timeoutMs} ms timeout</span>
          <span>{monitor.isActive ? "Active" : "Paused"}</span>
        </div>
      </div>

      <div className="monitor-stats">
        <div>
          <span className="monitor-stat-label">Last check</span>
          {lastCheck ? (
            <span className={`status-pill status-${lastCheck.status} monitor-pill`}>
              {statusLabels[lastCheck.status]}
            </span>
          ) : (
            <span className="monitor-stat-value">No checks yet</span>
          )}
        </div>
        <div>
          <span className="monitor-stat-label">Uptime, 24 h</span>
          <span className="monitor-stat-value mono">{uptime}</span>
        </div>
        <div>
          <span className="monitor-stat-label">Checked</span>
          <span className="monitor-stat-value">
            {lastCheck ? formatCheckedAt(lastCheck.checkedAt) : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
