"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MonitorRow } from "@/components/monitor-row";
import { VerificationNotice } from "@/components/verification-notice";
import {
  getMonitorSummary,
  isEmailUnverified,
  isUnauthorized,
  listMonitors,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import type { Monitor, MonitorSummary } from "@/lib/types";

interface DashboardError {
  message: string;
  verification: boolean;
}

export function Dashboard() {
  const router = useRouter();
  const [monitors, setMonitors] = useState<Monitor[] | null>(null);
  const [summaries, setSummaries] = useState<Map<number, MonitorSummary>>(
    () => new Map(),
  );
  const [error, setError] = useState<DashboardError | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    let active = true;
    (async () => {
      try {
        const list = await listMonitors(token);
        // Summaries are independent; ask for them all at once and keep the
        // ones that succeed so one failing monitor cannot blank the list.
        const results = await Promise.allSettled(
          list.map((monitor) => getMonitorSummary(token, monitor.id)),
        );
        const byId = new Map<number, MonitorSummary>();
        results.forEach((result, index) => {
          if (result.status === "fulfilled") {
            byId.set(list[index].id, result.value);
          }
        });

        if (active) {
          setMonitors(list);
          setSummaries(byId);
          setError(null);
        }
      } catch (cause) {
        if (!active) return;
        if (isUnauthorized(cause)) {
          clearToken();
          router.replace("/login");
          return;
        }
        if (isEmailUnverified(cause)) {
          setError({
            message: "The API needs a verified email before it returns monitors.",
            verification: true,
          });
          return;
        }
        setError({
          message:
            cause instanceof Error
              ? cause.message
              : "Could not load monitors. Try again.",
          verification: false,
        });
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [reloadKey, router]);

  function handleRetry() {
    setError(null);
    setLoading(true);
    setReloadKey((key) => key + 1);
  }

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1>Monitors</h1>
          <p>
            The sites you are watching and the result of their latest check.
          </p>
        </div>
        <Link href="/dashboard/monitors/new" className="btn btn-primary">
          Add monitor
        </Link>
      </div>

      {loading ? (
        <div aria-live="polite">
          <p className="app-loading-text">Loading monitors…</p>
          <div className="app-skeleton" />
          <div className="app-skeleton" />
          <div className="app-skeleton" />
        </div>
      ) : error?.verification ? (
        <VerificationNotice />
      ) : error ? (
        <div className="app-panel" role="alert">
          <h2>Monitors could not load</h2>
          <p>{error.message}</p>
          <div className="app-panel-actions">
            <button className="btn btn-primary" type="button" onClick={handleRetry}>
              Try again
            </button>
          </div>
        </div>
      ) : monitors?.length === 0 ? (
        <div className="app-panel">
          <h2>No monitors yet</h2>
          <p>
            Add a site to start collecting checks. Each monitor records status,
            response time and uptime.
          </p>
          <div className="app-panel-actions">
            <Link href="/dashboard/monitors/new" className="btn btn-primary">
              Add your first monitor
            </Link>
          </div>
        </div>
      ) : monitors ? (
        <div>
          <div className="app-list-head">
            <span>Monitor</span>
            <span>Latest results</span>
          </div>
          {monitors.map((monitor) => (
            <MonitorRow
              key={monitor.id}
              monitor={monitor}
              summary={summaries.get(monitor.id)}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}
