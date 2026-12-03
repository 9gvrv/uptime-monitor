"use client";

import { useState } from "react";
import { LoaderCircle, MoreHorizontal, ShieldAlert } from "lucide-react";
import { formatInterval } from "@/config/site";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusDot, getStatusLabel } from "@/components/dashboard/status-dot";
import { UptimeBar } from "@/components/dashboard/uptime-bar";
import type { MonitorDashboardItem } from "@/lib/monitors/schemas";
import { formatRelativeTime } from "@/lib/monitors/time";

export function MonitorRow({
  item,
  checking,
  updating,
  deleting,
  onCheck,
  onToggleActive,
  onDelete,
}: {
  item: MonitorDashboardItem;
  checking: boolean;
  updating: boolean;
  deleting: boolean;
  onCheck: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { monitor } = item;
  const protocol = monitor.url.startsWith("https://") ? "HTTPS" : "HTTP";
  const checkedText = item.detailsUnavailable && !item.lastCheckedAt
    ? "—"
    : item.status === "pending"
      ? "Waiting for first check"
      : item.status === "paused"
        ? "Paused"
        : item.lastCheckedAt
          ? `Checked ${formatRelativeTime(item.lastCheckedAt)}`
          : "—";
  const certificate = item.certificate;
  const certificateExpiring = certificate?.expiringSoon === true;
  const certificateExpired =
    certificate?.daysRemaining !== null &&
    certificate?.daysRemaining !== undefined &&
    certificate.daysRemaining < 0;

  return (
    <li
      aria-label={`${monitor.name}: ${getStatusLabel(item.status)}`}
      className="flex min-h-20 min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-3 py-3 outline-none transition-colors duration-150 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50 sm:gap-4 sm:px-4"
      tabIndex={0}
    >
      <StatusDot status={item.status} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-sm font-medium">{monitor.name}</h2>
          {item.status && (
            <span className="sr-only">{getStatusLabel(item.status)}</span>
          )}
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <Badge className="h-5 shrink-0 px-1.5 text-[10px]" variant="outline">
            {protocol}
          </Badge>
          <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
            {monitor.url}
          </span>
          <span className="hidden shrink-0 text-muted-foreground sm:inline">
            {checkedText}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground sm:hidden">
          {checkedText}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Badge className="hidden font-normal sm:inline-flex" variant="secondary">
          {formatInterval(monitor.intervalSeconds)}
        </Badge>
        <div className="hidden md:block">
          <UptimeBar checks={item.checks} />
        </div>
        <div className="min-w-11 text-right font-mono text-xs tabular-nums text-muted-foreground">
          {item.uptime24h === null ? "—" : `${item.uptime24h.toFixed(2)}%`}
        </div>
        {certificateExpiring && (
          <Badge
            aria-label={certificateExpired ? "Certificate expired" : "Certificate expiring soon"}
            className="hidden sm:inline-flex"
            variant={certificateExpired ? "status-down" : "status-paused"}
          >
            <ShieldAlert aria-hidden="true" />
            {certificateExpired ? "Expired" : `${certificate?.daysRemaining}d`}
          </Badge>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={`Actions for ${monitor.name}`}
              disabled={checking || updating || deleting}
              size="icon"
              variant="ghost"
            >
              {checking ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <MoreHorizontal aria-hidden="true" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={checking} onSelect={onCheck}>
              {checking ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : null}
              Check now
            </DropdownMenuItem>
            <DropdownMenuItem disabled={updating} onSelect={onToggleActive}>
              {updating ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : null}
              {monitor.isActive ? "Pause" : "Resume"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                setDeleteOpen(true);
              }}
              variant="destructive"
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AlertDialog onOpenChange={setDeleteOpen} open={deleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {monitor.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This monitor and its check history will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => {
                onDelete();
                setDeleteOpen(false);
              }}
            >
              {deleting ? "Deleting…" : "Delete monitor"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}
