import { z } from "zod";
import {
  certificateSchema,
  createMonitorResponseSchema,
  historyResponseSchema,
  monitorSchema,
  summarySchema,
  userSchema,
} from "@/lib/monitors/schemas";
import { proxyRequest } from "@/lib/monitors/proxy-client";

const monitorListSchema = z.array(monitorSchema);
const unknownSchema = z.unknown();

export function getSessionUser() {
  return proxyRequest("/auth/me", userSchema);
}

export function getMonitorPage(page: number, limit: number) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  return proxyRequest(`/monitors?${query}`, monitorListSchema);
}

export function getMonitorSummary(monitorId: number) {
  return proxyRequest(`/monitors/${monitorId}/summary`, summarySchema);
}

export function getMonitorHistory(monitorId: number, limit = 30) {
  const query = new URLSearchParams({ limit: String(limit) });
  // The Worker exposes check history on the singular /:id/check route.
  return proxyRequest(
    `/monitors/${monitorId}/check?${query}`,
    historyResponseSchema,
  );
}

export function getMonitorCertificate(monitorId: number) {
  return proxyRequest(
    `/monitors/${monitorId}/certificate`,
    certificateSchema.nullable(),
  );
}

export function createMonitor(input: {
  name: string;
  url: string;
  intervalSeconds: number;
  timeoutMs: number;
}) {
  return proxyRequest("/monitors", createMonitorResponseSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function runMonitorCheck(monitorId: number) {
  return proxyRequest(`/monitors/${monitorId}/check`, unknownSchema, {
    method: "POST",
  });
}

export function setMonitorActive(monitorId: number, isActive: boolean) {
  return proxyRequest(`/monitors/${monitorId}`, unknownSchema, {
    method: "PUT",
    body: JSON.stringify({ isActive }),
  });
}

export function deleteMonitor(monitorId: number) {
  return proxyRequest(`/monitors/${monitorId}`, unknownSchema, {
    method: "DELETE",
  });
}
