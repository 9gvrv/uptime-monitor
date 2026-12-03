"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Filter,
  RefreshCw,
  Search,
  TriangleAlert,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { MonitorRow } from "@/components/dashboard/monitor-row";
import { NewMonitorSheet } from "@/components/dashboard/new-monitor-sheet";

import {
  SummaryRail,
  SummaryRailSkeleton,
} from "@/components/dashboard/summary-rail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  deleteMonitor,
  runMonitorCheck,
  setMonitorActive,
} from "@/lib/monitors/api";
import { getDashboardData, deriveMonitorStatus } from "@/lib/monitors/dashboard-data";
import { queryKeys } from "@/lib/monitors/query-keys";
import {
  MONITOR_STATUSES,
  type DashboardData,
  type MonitorDashboardItem,
  type MonitorStatus,
} from "@/lib/monitors/schemas";
import { formatUpdatedAgo } from "@/lib/monitors/time";

const sortOptions = ["down-first", "name", "uptime", "response"] as const;
type SortOption = (typeof sortOptions)[number];
const EMPTY_MONITORS: MonitorDashboardItem[] = [];

const statusLabels: Record<MonitorStatus, string> = {
  up: "Up",
  down: "Down",
  degraded: "Degraded",
  paused: "Paused",
  pending: "Waiting for first check",
};

function MonitorListSkeleton() {
  return (
    <ul aria-label="Loading monitors" className="flex flex-col gap-2" role="status">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <li
          className="flex min-h-20 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
          key={row}
        >
          <Skeleton className="size-5 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-3/4" />
          </div>
          <Skeleton className="hidden h-5 w-32 md:block" />
          <Skeleton className="h-4 w-12" />
          <Skeleton className="size-8" />
        </li>
      ))}
    </ul>
  );
}

export function DashboardLoadingState() {
  return (
    <section
      aria-label="Loading monitoring dashboard"
      className="grid gap-6 min-[1280px]:grid-cols-[minmax(0,1fr)_320px] min-[1280px]:grid-rows-[auto_1fr]"
      role="status"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="size-8" />
          <Skeleton className="h-8 w-32" />
        </div>
      </header>
      <div className="min-[1280px]:col-start-2 min-[1280px]:row-span-2 min-[1280px]:row-start-1">
        <SummaryRailSkeleton />
      </div>
      <div className="min-w-0 min-[1280px]:col-start-1 min-[1280px]:row-start-2">
        <div className="mb-4 flex flex-wrap gap-3">
          <Skeleton className="h-9 min-w-56 flex-1" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-36" />
        </div>
        <MonitorListSkeleton />
      </div>
    </section>
  );
}

function sortMonitors(items: MonitorDashboardItem[], sort: SortOption) {
  const statusPriority: Record<MonitorStatus, number> = {
    down: 0,
    degraded: 1,
    pending: 2,
    paused: 3,
    up: 4,
  };

  return [...items].sort((left, right) => {
    if (sort === "name") {
      return left.monitor.name.localeCompare(right.monitor.name);
    }
    if (sort === "uptime") {
      if (left.uptime24h === null) return right.uptime24h === null ? 0 : 1;
      if (right.uptime24h === null) return -1;
      return right.uptime24h - left.uptime24h;
    }
    if (sort === "response") {
      if (left.averageResponseMs === null) {
        return right.averageResponseMs === null ? 0 : 1;
      }
      if (right.averageResponseMs === null) return -1;
      return left.averageResponseMs - right.averageResponseMs;
    }

    const leftPriority = left.status ? statusPriority[left.status] : 2;
    const rightPriority = right.status ? statusPriority[right.status] : 2;
    return leftPriority - rightPriority;
  });
}

function EmptyMonitors({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-10 text-center">
      <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Search aria-hidden="true" className="size-5" />
      </div>
      <h2 className="text-base font-medium">No monitors yet</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Add your first monitor to start tracking uptime.
      </p>
      <Button className="mt-5" onClick={onCreate}>
        New monitor
      </Button>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="flex min-h-72 items-center justify-center p-6 text-center">
      <div className="flex max-w-sm flex-col items-center">
        <TriangleAlert
          aria-hidden="true"
          className="mb-4 size-6 text-destructive"
        />
        <h2 className="text-base font-medium">Could not load monitors</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Check your connection, then try again.
        </p>
        <Button className="mt-5" onClick={onRetry} variant="outline">
          Try again
        </Button>
      </div>
    </Card>
  );
}

function SearchField({
  initialValue,
  onSearchChange,
}: {
  initialValue: string;
  onSearchChange: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  return (
    <Input
      className="pl-9"
      id="monitor-search"
      onChange={(event) => {
        const nextValue = event.target.value;
        setValue(nextValue);
        if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
        timeoutRef.current = window.setTimeout(
          () => onSearchChange(nextValue),
          250,
        );
      }}
      placeholder="Search monitors"
      type="search"
      value={value}
    />
  );
}

function SearchAndFilters({
  initialSearch,
  onSearchChange,
  selectedStatuses,
  onStatusChange,
  sort,
  onSortChange,
}: {
  initialSearch: string;
  onSearchChange: (value: string) => void;
  selectedStatuses: MonitorStatus[];
  onStatusChange: (status: MonitorStatus, checked: boolean) => void;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
}) {
  const filteredCount = selectedStatuses.length;

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
        <label className="sr-only" htmlFor="monitor-search">
          Search monitors by name or URL
        </label>
        <Search
          aria-hidden="true"
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <SearchField
          initialValue={initialSearch}
          key={initialSearch}
          onSearchChange={onSearchChange}
        />
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="justify-start sm:justify-center" variant="outline">
            <Filter aria-hidden="true" />
            Filter
            {filteredCount < MONITOR_STATUSES.length && (
              <Badge className="ml-1 px-1.5" variant="secondary">
                {filteredCount}
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {MONITOR_STATUSES.map((status) => (
            <DropdownMenuCheckboxItem
              checked={selectedStatuses.includes(status)}
              key={status}
              onCheckedChange={(checked) =>
                onStatusChange(status, checked === true)
              }
            >
              {statusLabels[status]}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Select onValueChange={(value) => onSortChange(value as SortOption)} value={sort}>
        <SelectTrigger aria-label="Sort monitors" className="w-full sm:w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          <SelectItem value="down-first">Down first</SelectItem>
          <SelectItem value="name">Name</SelectItem>
          <SelectItem value="uptime">Uptime</SelectItem>
          <SelectItem value="response">Response time</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function DashboardHeader({
  count,
  updatedLabel,
  refreshing,
  onRefresh,
  onCreate,
}: {
  count: number;
  updatedLabel: string;
  refreshing: boolean;
  onRefresh: () => void;
  onCreate: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-baseline gap-2.5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Monitoring<span className="text-primary">.</span>
        </h1>
        <span className="text-sm text-muted-foreground">
          {count} {count === 1 ? "monitor" : "monitors"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-muted-foreground">
          {updatedLabel}
        </span>
        <Button
          aria-label="Refresh monitoring data"
          disabled={refreshing}
          onClick={onRefresh}
          size="icon"
          variant="outline"
        >
          <RefreshCw
            aria-hidden="true"
            className={refreshing ? "animate-spin" : ""}
          />
        </Button>
        <Button onClick={onCreate}>New monitor</Button>
      </div>
    </header>
  );
}

function PageGrid({ children }: { children: ReactNode }) {
  return (
    <section className="grid gap-6 min-[1280px]:grid-cols-[minmax(0,1fr)_320px] min-[1280px]:grid-rows-[auto_1fr]">
      {children}
    </section>
  );
}

export function MonitoringDashboard() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const searchQuery = searchParams.get("q") ?? "";
  const statusParam = searchParams.get("status");
  const sortParam = searchParams.get("sort");
  const sort: SortOption = sortOptions.includes(sortParam as SortOption)
    ? (sortParam as SortOption)
    : "down-first";
  const selectedStatuses = useMemo(() => {
    if (statusParam === null) return [...MONITOR_STATUSES];
    if (statusParam === "none") return [];
    return statusParam
      .split(",")
      .filter((status): status is MonitorStatus =>
        MONITOR_STATUSES.includes(status as MonitorStatus),
      );
  }, [statusParam]);
  const [now, setNow] = useState(0);
  const [newMonitorOpen, setNewMonitorOpen] = useState(false);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: getDashboardData,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParamsString);
      if (value) params.set(key, value);
      else params.delete(key);
      const nextSearch = params.toString();
      router.replace(`${pathname}${nextSearch ? `?${nextSearch}` : ""}`, {
        scroll: false,
      });
    },
    [pathname, router, searchParamsString],
  );


  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);

  const data = dashboardQuery.data;
  const allMonitors = data?.monitors ?? EMPTY_MONITORS;
  const searchValue = searchQuery.trim().toLocaleLowerCase();
  const visibleMonitors = useMemo(() => {
    const filtered = allMonitors.filter((item) => {
      const matchesText =
        !searchValue ||
        item.monitor.name.toLocaleLowerCase().includes(searchValue) ||
        item.monitor.url.toLocaleLowerCase().includes(searchValue);
      const matchesStatus =
        item.status !== null && selectedStatuses.includes(item.status);
      return matchesText && matchesStatus;
    });
    return sortMonitors(filtered, sort);
  }, [allMonitors, searchValue, selectedStatuses, sort]);

  if (dashboardQuery.isPending) return <DashboardLoadingState />;

  const updatedLabel = dashboardQuery.dataUpdatedAt
    ? formatUpdatedAgo(
        dashboardQuery.dataUpdatedAt,
        now || dashboardQuery.dataUpdatedAt,
      )
    : "Updated just now";

  async function checkNow(monitorId: number) {
    setCheckingId(monitorId);
    try {
      await runMonitorCheck(monitorId);
      toast.success("Check completed");
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Check failed");
    } finally {
      setCheckingId(null);
    }
  }

  async function toggleActive(item: MonitorDashboardItem) {
    const monitorId = item.monitor.id;
    const isActive = !item.monitor.isActive;
    const previous = queryClient.getQueryData<DashboardData>(queryKeys.dashboard);

    queryClient.setQueryData<DashboardData>(queryKeys.dashboard, (current) => {
      if (!current) return current;
      return {
        ...current,
        monitors: current.monitors.map((currentItem) => {
          if (currentItem.monitor.id !== monitorId) return currentItem;
          const monitor = { ...currentItem.monitor, isActive };
          return {
            ...currentItem,
            monitor,
            status: deriveMonitorStatus(
              monitor,
              currentItem.latestCheckStatus,
              currentItem.checksLoaded,
            ),
          };
        }),
      };
    });

    setUpdatingId(monitorId);
    try {
      await setMonitorActive(monitorId, isActive);
      toast.success(isActive ? "Monitor resumed" : "Monitor paused");
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    } catch (error) {
      if (previous) queryClient.setQueryData(queryKeys.dashboard, previous);
      toast.error(error instanceof Error ? error.message : "Could not update monitor");
    } finally {
      setUpdatingId(null);
    }
  }

  async function removeMonitor(monitorId: number) {
    setDeletingId(monitorId);
    try {
      await deleteMonitor(monitorId);
      toast.success("Monitor deleted");
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete monitor");
    } finally {
      setDeletingId(null);
    }
  }

  function changeStatus(status: MonitorStatus, checked: boolean) {
    const next = new Set(selectedStatuses);
    if (checked) next.add(status);
    else next.delete(status);
    const value =
      next.size === MONITOR_STATUSES.length
        ? ""
        : next.size === 0
          ? "none"
          : MONITOR_STATUSES.filter((entry) => next.has(entry)).join(",");
    updateParam("status", value);
  }

  function clearFilters() {
    router.replace(pathname, { scroll: false });
  }

  const queryFailed = dashboardQuery.isError && !data;
  const count = allMonitors.length;

  return (
    <>
      <PageGrid>
        <DashboardHeader
          count={count}
          onCreate={() => setNewMonitorOpen(true)}
          onRefresh={() => void dashboardQuery.refetch()}
          refreshing={dashboardQuery.isFetching}
          updatedLabel={updatedLabel}
        />

        <div className="min-[1280px]:col-start-2 min-[1280px]:row-span-2 min-[1280px]:row-start-1">
          {data ? (
            <SummaryRail data={data} updatedLabel={updatedLabel} />
          ) : (
            <SummaryRailSkeleton />
          )}
        </div>

        <div className="min-w-0 min-[1280px]:col-start-1 min-[1280px]:row-start-2">
          {queryFailed ? (
            <ErrorState onRetry={() => void dashboardQuery.refetch()} />
          ) : count === 0 ? (
            <EmptyMonitors onCreate={() => setNewMonitorOpen(true)} />
          ) : (
            <>
              <SearchAndFilters
                initialSearch={searchQuery}
                onSearchChange={(value) => updateParam("q", value)}
                onStatusChange={changeStatus}
                onSortChange={(value) =>
                  updateParam("sort", value === "down-first" ? "" : value)
                }
                selectedStatuses={selectedStatuses}
                sort={sort}
              />
              {data?.capped && (
                <p className="mb-3 text-xs text-muted-foreground" role="status">
                  Showing the first 300 monitors. Refine your search to find a monitor.
                </p>
              )}
              {visibleMonitors.length === 0 ? (
                <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-border bg-card px-6 text-center">
                  <p className="text-sm font-medium">No monitors match these filters.</p>
                  <Button className="mt-3" onClick={clearFilters} variant="outline">
                    Clear filters
                  </Button>
                </div>
              ) : (
                <ul aria-label="Monitors" className="flex flex-col gap-2">
                  {visibleMonitors.map((item) => (
                    <MonitorRow
                      checking={checkingId === item.monitor.id}
                      deleting={deletingId === item.monitor.id}
                      item={item}
                      key={item.monitor.id}
                      onCheck={() => void checkNow(item.monitor.id)}
                      onDelete={() => void removeMonitor(item.monitor.id)}
                      onToggleActive={() => void toggleActive(item)}
                      updating={updatingId === item.monitor.id}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </PageGrid>

      <NewMonitorSheet
        onOpenChange={setNewMonitorOpen}
        open={newMonitorOpen}
      />
    </>
  );
}

export function DashboardErrorFallback({
  onRetry,
}: {
  onRetry: () => void;
}) {
  return (
    <div className="grid gap-6 min-[1280px]:grid-cols-[minmax(0,1fr)_320px]">
      <ErrorState onRetry={onRetry} />
      <SummaryRailSkeleton />
    </div>
  );
}
