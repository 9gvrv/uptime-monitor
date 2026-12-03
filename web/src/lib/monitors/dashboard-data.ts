import {
  getMonitorCertificate,
  getMonitorHistory,
  getMonitorPage,
  getMonitorSummary,
} from "@/lib/monitors/api";
import type {
  CheckHistoryItem,
  CheckStatus,
  DashboardData,
  Monitor,
  MonitorDashboardItem,
  MonitorStatus,
  MonitorSummary,
} from "@/lib/monitors/schemas";

const PAGE_SIZE = 100;
const MAX_MONITORS = 300;
const DETAIL_CONCURRENCY = 6;
const CERTIFICATE_CACHE_MS = 10 * 60 * 1000;

const certificateCache = new Map<
  number,
  { savedAt: number; value: Awaited<ReturnType<typeof getMonitorCertificate>> }
>();

export function deriveMonitorStatus(
  monitor: Monitor,
  latestCheckStatus: CheckStatus | null,
  checksLoaded: boolean,
): MonitorStatus | null {
  if (!monitor.isActive) return "paused";
  if (latestCheckStatus) return latestCheckStatus;
  return checksLoaded ? "pending" : null;
}

async function getCertificate(monitorId: number) {
  const cached = certificateCache.get(monitorId);
  if (cached && Date.now() - cached.savedAt < CERTIFICATE_CACHE_MS) {
    return cached.value;
  }

  const certificate = await getMonitorCertificate(monitorId);
  certificateCache.set(monitorId, { savedAt: Date.now(), value: certificate });
  return certificate;
}

async function loadMonitorDetails(
  monitor: Monitor,
): Promise<MonitorDashboardItem> {
  let summary: MonitorSummary | null = null;
  let summaryFailed = false;
  try {
    summary = await getMonitorSummary(monitor.id);
  } catch {
    summaryFailed = true;
  }

  let history: CheckHistoryItem[] = [];
  let historyFailed = false;
  try {
    history = (await getMonitorHistory(monitor.id, 30)).healthChecks;
  } catch {
    historyFailed = true;
  }

  const latestHistoryCheck = history[0] ?? null;
  const latestSummaryCheck = summary?.lastHealthCheckInfo ?? null;
  const latestCheckStatus =
    latestHistoryCheck?.status ?? latestSummaryCheck?.status ?? null;
  const lastCheckedAt =
    latestHistoryCheck?.checkedAt ?? latestSummaryCheck?.checkedAt ?? null;
  const checksLoaded = !summaryFailed || !historyFailed;

  let certificate = null;
  if (
    monitor.isActive &&
    monitor.certificateCheckEnabled &&
    monitor.url.startsWith("https://")
  ) {
    try {
      certificate = await getCertificate(monitor.id);
    } catch {
      certificate = null;
    }
  }

  return {
    monitor,
    status: deriveMonitorStatus(monitor, latestCheckStatus, checksLoaded),
    latestCheckStatus,
    lastCheckedAt,
    checks: history,
    checksLoaded,
    uptime24h: summary?.uptimePercentage ?? null,
    averageResponseMs: summary?.overallStatus?.averageTotalMs ?? null,
    certificate,
    detailsUnavailable: summaryFailed || historyFailed,
  };
}

async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  mapper: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let cursor = 0;

  async function worker() {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= values.length) return;
      results[index] = await mapper(values[index]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, () => worker()),
  );
  return results;
}

export async function getDashboardData(): Promise<DashboardData> {
  const monitors: Monitor[] = [];
  let page = 1;
  let capped = false;

  while (monitors.length < MAX_MONITORS) {
    const currentPage = await getMonitorPage(page, PAGE_SIZE);
    const remaining = MAX_MONITORS - monitors.length;
    monitors.push(...currentPage.slice(0, remaining));

    if (currentPage.length < PAGE_SIZE) break;
    if (monitors.length >= MAX_MONITORS) {
      capped = true;
      break;
    }
    page += 1;
  }

  const dashboardMonitors = await mapWithConcurrency(
    monitors,
    DETAIL_CONCURRENCY,
    loadMonitorDetails,
  );

  return { monitors: dashboardMonitors, capped };
}
