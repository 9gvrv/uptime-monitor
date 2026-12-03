import {
  Activity,
  Boxes,
  CircleCheck,
  CircleX,
  FolderTree,
  Globe2,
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
  { icon: Activity, label: "Overview", active: true },
  { icon: Globe2, label: "Monitors", active: false },
  { icon: FolderTree, label: "Groups", active: false },
  { icon: ShieldCheck, label: "Certificates", active: false },
];

export function ProductPreview() {
  return (
    <section
      aria-labelledby="product-preview-title"
      className="border-b border-border px-4 py-12 lg:px-6"
    >
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-medium" id="product-preview-title">
            A clearer view of your monitors
          </h2>
          <p className="text-sm text-muted-foreground">
            An illustrative preview of the monitoring workspace. Example data,
            not live results.
          </p>
        </div>

        <Card
          aria-label="Static example of the future monitoring dashboard"
          className="p-0"
          role="group"
        >
          <div className="grid grid-cols-1 md:grid-cols-[12rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_20rem]">
            <aside className="hidden flex-col gap-6 border-b border-border bg-sidebar p-4 md:flex md:border-r md:border-b-0 xl:p-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Activity aria-hidden="true" className="size-4 text-primary" />
                Workspace
              </div>
              <nav aria-label="Example dashboard navigation" className="flex flex-col gap-1">
                {sidebarItems.map(({ icon: Icon, label, active }) => (
                  <div
                    aria-current={active ? "page" : undefined}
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
              <div className="mt-auto flex items-center gap-2 border-t border-sidebar-border pt-4 text-xs text-muted-foreground">
                <Boxes aria-hidden="true" className="size-4" />
                Example workspace
              </div>
            </aside>

            <div className="flex min-w-0 flex-col gap-4 p-4 xl:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium">Monitors</h3>
                  <p className="text-xs text-muted-foreground">
                    Example check history
                  </p>
                </div>
                <Badge variant="outline">Preview data</Badge>
              </div>
              <div className="flex flex-col">
                {monitors.map((monitor) => (
                  <div
                    className="flex flex-col gap-3 border-b border-border py-4 last:border-b-0 last:pb-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center"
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
                    <div
                      aria-label="Illustrative status history"
                      className="flex min-w-0 gap-1"
                      role="img"
                    >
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

            <aside className="flex flex-col gap-4 border-t border-border bg-muted/30 p-4 md:col-span-2 xl:col-span-1 xl:border-t-0 xl:border-l xl:p-5">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-medium">Summary</h3>
                <p className="text-xs text-muted-foreground">
                  Where key details live
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-3">
                  <Activity
                    aria-hidden="true"
                    className="mt-0.5 size-4 text-muted-foreground"
                  />
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-medium">Availability</p>
                    <p className="text-xs text-muted-foreground">
                      Rolling 24-hour uptime
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-3">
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
                <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-3">
                  <FolderTree
                    aria-hidden="true"
                    className="mt-0.5 size-4 text-muted-foreground"
                  />
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-medium">Groups</p>
                    <p className="text-xs text-muted-foreground">
                      Related monitors together
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </Card>
      </div>
    </section>
  );
}
