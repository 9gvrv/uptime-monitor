import type { CheckResult } from "@/lib/api";

function formatCheckedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatDuration(ms: number | null): string {
  return ms === null ? "—" : `${ms} ms`;
}

const statusLabels: Record<CheckResult["status"], string> = {
  up: "Up",
  degraded: "Degraded",
  down: "Down",
};

export function CheckResultView({ result }: { result: CheckResult }) {
  return (
    <div className="result-card">
      <div className="result-head">
        <span className={`status-pill status-${result.status}`}>
          {statusLabels[result.status]}
        </span>
        <span className="result-url mono">{result.url}</span>
      </div>

      <dl className="result-grid">
        <div>
          <dt>Status code</dt>
          <dd className="mono">{result.statusCode ?? "—"}</dd>
        </div>
        <div>
          <dt>Total time</dt>
          <dd className="mono">{formatDuration(result.timings.totalMs)}</dd>
        </div>
        <div>
          <dt>Time to first byte</dt>
          <dd className="mono">{formatDuration(result.timings.ttfbMs)}</dd>
        </div>
        <div>
          <dt>Redirects</dt>
          <dd className="mono">{result.redirectCount}</dd>
        </div>
      </dl>

      {result.finalUrl && result.finalUrl !== result.url ? (
        <p className="result-detail">
          Final URL <span className="mono">{result.finalUrl}</span>
        </p>
      ) : null}

      {result.error ? (
        <p className="result-error">
          <span className="mono">{result.error.type}</span> —{" "}
          {result.error.message}
        </p>
      ) : null}

      <p className="result-time">Checked {formatCheckedAt(result.checkedAt)}</p>
    </div>
  );
}
