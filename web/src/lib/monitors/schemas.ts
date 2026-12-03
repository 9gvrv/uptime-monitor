import { z } from "zod";

const timestampSchema = z.string().datetime();

export const checkStatusSchema = z.enum(["up", "down", "degraded"]);
export const monitorStatusSchema = z.enum([
  "up",
  "down",
  "degraded",
  "paused",
  "pending",
]);
export const MONITOR_STATUSES = monitorStatusSchema.options;

export const userSchema = z.object({
  id: z.number().positive(),
  email: z.email(),
  createdAt: timestampSchema,
  emailVerifiedAt: timestampSchema.nullable(),
  emailVerified: z.boolean(),
});

// GET /monitors selects the database row directly; unlike the create response,
// it includes certificateCheckEnabled and the certificate scheduling fields.
export const monitorSchema = z.object({
  id: z.number().positive(),
  userId: z.number().positive(),
  groupId: z.number().positive().nullable(),
  name: z.string(),
  url: z.string().url(),
  isActive: z.boolean(),
  intervalSeconds: z.number().int().min(30).max(86_400),
  timeoutMs: z.number().int().min(100).max(60_000),
  alertsEnabled: z.boolean(),
  alertAfterSeconds: z.number().int().positive(),
  nextCheckAt: timestampSchema,
  lastCheckedAt: timestampSchema.nullable(),
  certificateCheckEnabled: z.boolean(),
  nextCertificateCheckAt: timestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const checkHistoryItemSchema = z.object({
  id: z.number().positive(),
  monitorId: z.number().positive(),
  status: checkStatusSchema,
  statusCode: z.number().nullable(),
  finalUrl: z.string().nullable(),
  redirectCount: z.number().int().nonnegative(),
  ttfbMs: z.number().int().nonnegative().nullable(),
  totalMs: z.number().int().nonnegative(),
  errorType: z.string().nullable(),
  errorMessage: z.string().nullable(),
  region: z.string().nullable(),
  checkedAt: timestampSchema,
});

export const historyResponseSchema = z.object({
  name: z.string(),
  healthChecks: z.array(checkHistoryItemSchema),
});

export const summarySchema = z.object({
  lastHealthCheckInfo: z
    .object({
      status: checkStatusSchema,
      statusCode: z.number().nullable(),
      checkedAt: timestampSchema,
    })
    .nullable(),
  overallStatus: z
    .object({
      averageTtfbMs: z.number().nullable(),
      averageTotalMs: z.number().nullable(),
    })
    .nullable(),
  uptimePercentage: z.number().nullable(),
});

export const certificateSchema = z.object({
  monitorId: z.number().positive(),
  status: z.enum(["valid", "invalid", "error"]),
  subject: z.string().nullable(),
  issuer: z.string().nullable(),
  serialNumber: z.string().nullable(),
  fingerprintSha256: z.string().nullable(),
  validFrom: timestampSchema.nullable(),
  validTo: timestampSchema.nullable(),
  protocol: z.string().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  checkedAt: timestampSchema,
  daysRemaining: z.number().int().nullable(),
  expiringSoon: z.boolean(),
});

export const createMonitorResponseSchema = z.object({
  id: z.number().positive(),
});

export type User = z.infer<typeof userSchema>;
export type Monitor = z.infer<typeof monitorSchema>;
export type CheckStatus = z.infer<typeof checkStatusSchema>;
export type MonitorStatus = z.infer<typeof monitorStatusSchema>;
export type CheckHistoryItem = z.infer<typeof checkHistoryItemSchema>;
export type MonitorSummary = z.infer<typeof summarySchema>;
export type CertificateInfo = z.infer<typeof certificateSchema>;

export type MonitorDashboardItem = {
  monitor: Monitor;
  status: MonitorStatus | null;
  latestCheckStatus: CheckStatus | null;
  lastCheckedAt: string | null;
  checks: CheckHistoryItem[];
  checksLoaded: boolean;
  uptime24h: number | null;
  averageResponseMs: number | null;
  certificate: CertificateInfo | null;
  detailsUnavailable: boolean;
};

export type DashboardData = {
  monitors: MonitorDashboardItem[];
  capped: boolean;
};
