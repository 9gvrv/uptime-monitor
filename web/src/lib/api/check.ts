import { z } from "zod";
import { request } from "@/lib/api/request";

export const checkResultSchema = z.object({
  url: z.string(),
  checkedAt: z.iso.datetime(),
  status: z.enum(["up", "down", "degraded"]),
  isUp: z.boolean(),
  statusCode: z.number().int().nullable(),
  finalUrl: z.string().nullable(),
  redirectCount: z.number().int().nonnegative(),
  timings: z.object({
    ttfbMs: z.number().int().nonnegative().nullable(),
    totalMs: z.number().int().nonnegative(),
  }),
  error: z
    .object({
      type: z.enum([
        "invalid_url",
        "blocked_host",
        "dns_failure",
        "timeout",
        "network_error",
        "too_many_redirects",
        "unexpected_status",
      ]),
      message: z.string(),
    })
    .nullable(),
});

export type CheckResult = z.infer<typeof checkResultSchema>;

export function tryCheck(url: string): Promise<CheckResult> {
  return request("/api/v1/monitors/check/try", checkResultSchema, {
    method: "POST",
    body: JSON.stringify({ url }),
    signal: AbortSignal.timeout(15_000),
  });
}
