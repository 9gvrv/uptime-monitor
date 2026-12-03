import {
  Activity,
  BellRing,
  CircleCheck,
  CircleX,
  Plus,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const monitors = [
  {
    name: "api.example.com",
    detail: "API service",
    status: "up",
    history: ["up", "up", "up", "up", "up", "up", "up", "up"],
  },
  {
    name: "status.example.com",
    detail: "Status endpoint",
    status: "degraded",
    history: ["up", "up", "up", "degraded", "up", "degraded", "up", "up"],
  },
  {
    name: "docs.example.com",
    detail: "Documentation",
    status: "down",
    history: ["up", "up", "down", "down", "up", "up", "up", "up"],
  },
] as const;

const historyClass = {
  up: "bg-status-up",
  down: "bg-status-down",
  degraded: "bg-status-paused",
} as const;

function PreviewStatus({ status }: { status: (typeof monitors)[number]["status"] }) {
  if (status === "up") {
    return (
      <Badge variant="status-up">
        <CircleCheck aria-hidden="true" />
        Up
      </Badge>
    );
  }

  if (status === "degraded") {
    return (
      <Badge variant="status-paused">
        <TriangleAlert aria-hidden="true" />
        Degraded
      </Badge>
    );
  }

  return (
    <Badge variant="status-down">
      <CircleX aria-hidden="true" />
      Down
    </Badge>
  );
}

const sidebarItems = [
  { icon: Activity, label: "Dashboard", active: true },
  { icon: Plus, label: "Add Monitor", active: false },
  { icon: BellRing, label: "Incidents", active: false },
];

export function ProductPreview() {
  return (
    <section
      aria-hidden="true"
      className="mx-auto w-full max-w-[1400px] px-4 pb-12 sm:px-8 lg:px-12"
    >
      <div
        className="mx-auto max-w-6xl"
        style={{
          maskImage: "linear-gradient(to bottom, black 0%, black 78%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, black 0%, black 78%, transparent 100%)",
        }}
      >
        <Card className="overflow-hidden rounded-2xl p-1.5">
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="grid min-w-0 grid-cols-1 md:grid-cols-[12rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_18rem]">
              <aside className="hidden flex-col gap-6 border-b border-border bg-sidebar p-4 md:flex md:border-r md:border-b-0">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Activity aria-hidden="true" className="size-4 text-muted-foreground" />
                  Sample workspace
                </div>
                <nav className="flex flex-col gap-1">
                  {sidebarItems.map(({ icon: Icon, label, active }) => (
                    <div
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                        active
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground"
                      }`}
                      key={label}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                      {label}
                    </div>
                  ))}
                </nav>
                <div className="mt-auto text-xs text-muted-foreground">
                  Example data
                </div>
              </aside>

              <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-sm font-medium">Monitors</h2>
                    <p className="text-xs text-muted-foreground">
                      Recent check history
                    </p>
                  </div>
                  <Badge variant="outline">Sample data</Badge>
                </div>
                <div className="flex min-w-0 flex-col">
                  {monitors.map((monitor) => (
                    <div
                      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 border-b border-border py-4 last:border-b-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(5rem,0.8fr)_auto]"
                      key={monitor.name}
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="break-all font-mono text-xs">
                          {monitor.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {monitor.detail}
                        </span>
                      </div>
                      <div className="col-span-2 flex min-w-0 gap-1 sm:col-span-1">
                        {monitor.history.map((status, index) => (
                          <span
                            className={`h-2 min-w-0 flex-1 rounded-sm ${historyClass[status]}`}
                            key={`${monitor.name}-${index}`}
                          />
                        ))}
                      </div>
                      <PreviewStatus status={monitor.status} />
                    </div>
                  ))}
                </div>
              </div>

              <aside className="hidden flex-col gap-4 border-l border-border bg-muted/30 p-4 xl:flex">
                <div className="flex flex-col gap-1">
                  <h2 className="text-sm font-medium">At a glance</h2>
                  <p className="text-xs text-muted-foreground">Sample overview</p>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
                    <Activity
                      aria-hidden="true"
                      className="mt-0.5 size-4 text-muted-foreground"
                    />
                    <div className="flex flex-col gap-1">
                      <p className="text-xs font-medium">Availability</p>
                      <p className="text-xs text-muted-foreground">
                        Recent status history
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
                    <ShieldCheck
                      aria-hidden="true"
                      className="mt-0.5 size-4 text-muted-foreground"
                    />
                    <div className="flex flex-col gap-1">
                      <p className="text-xs font-medium">Certificates</p>
                      <p className="text-xs text-muted-foreground">
                        Expiry status and warnings
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
