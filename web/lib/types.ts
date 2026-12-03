/** Shapes returned by the Worker's authenticated monitor routes. */

export type CheckStatus = "up" | "down" | "degraded";

export interface Monitor {
  id: number;
  name: string;
  url: string;
  isActive: boolean;
  intervalSeconds: number;
  timeoutMs: number;
  alertsEnabled: boolean;
  alertAfterSeconds: number;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt?: string | null;
  nextCheckAt?: string;
  groupId?: number | null;
}

export interface MonitorSummary {
  lastHealthCheckInfo: {
    status: CheckStatus;
    statusCode: number | null;
    checkedAt: string;
  } | null;
  overallStatus: {
    averageTtfbMs: number | null;
    averageTotalMs: number | null;
  } | null;
  uptimePercentage: number | null;
}

export interface CreateMonitorInput {
  name: string;
  url: string;
  intervalSeconds?: number;
  timeoutMs?: number;
}
