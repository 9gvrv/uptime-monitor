import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DEFAULT_CHECK_INTERVAL_SECONDS,
  MAX_CHECK_INTERVAL_SECONDS,
  MIN_CHECK_INTERVAL_SECONDS,
  formatInterval,
} from "@/config/site";

const features = [
  {
    title: "HTTP and HTTPS checks",
    description: `Monitor public URLs every ${formatInterval(DEFAULT_CHECK_INTERVAL_SECONDS)} by default. Choose an interval from ${formatInterval(MIN_CHECK_INTERVAL_SECONDS)} to ${formatInterval(MAX_CHECK_INTERVAL_SECONDS)} and configure a timeout.`,
    className: "md:col-span-4 md:row-span-2",
  },
  {
    title: "Response-time metrics",
    description:
      "See response timing and a rolling uptime percentage based on the last 24 hours of checks.",
    className: "md:col-span-2",
  },
  {
    title: "Check history",
    description:
      "Review individual results and filter history by up, down, or degraded status.",
    className: "md:col-span-2",
  },
  {
    title: "TLS certificate monitoring",
    description:
      "Check HTTPS certificates and see a warning when expiry is within 30 days.",
    className: "md:col-span-2 md:row-span-2",
  },
  {
    title: "Monitor groups",
    description:
      "Organize related monitors into groups and keep the list easier to scan.",
    className: "md:col-span-4",
  },
  {
    title: "Verified accounts",
    description:
      "Verify your email before creating or managing monitors and groups.",
    className: "md:col-span-2",
  },
] as const;

export function Features() {
  return (
    <section
      aria-labelledby="features-title"
      className="mx-auto w-full max-w-[1400px] px-4 py-20 sm:px-8 md:py-28 lg:px-12"
      id="features"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-12">
        <header className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">Monitoring essentials</p>
          <h2
            className="text-3xl font-semibold tracking-tight md:text-4xl"
            id="features-title"
          >
            What you can monitor
          </h2>
          <p className="max-w-2xl text-muted-foreground">
            The essentials for understanding availability and response behavior.
          </p>
        </header>

        <div className="grid gap-4 md:auto-rows-[minmax(10rem,1fr)] md:grid-cols-6">
          {features.map((feature) => (
            <Card className={feature.className} key={feature.title}>
              <CardContent className="flex h-full flex-col justify-between gap-8 pt-5">
                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-medium tracking-tight">
                    {feature.title}
                  </h3>
                  <p className="max-w-md text-sm leading-6 text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
                {feature.title === "HTTP and HTTPS checks" ? (
                  <div className="flex flex-wrap gap-x-8 gap-y-3 text-xs text-muted-foreground">
                    <p>
                      Default cadence: {formatInterval(DEFAULT_CHECK_INTERVAL_SECONDS)}
                    </p>
                    <p>Timeout can be configured</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
          <Card className="md:col-span-2">
            <CardContent className="flex h-full flex-col justify-between gap-8 pt-5">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-medium tracking-tight">
                    Incident alerts
                  </h3>
                  <Badge variant="outline">Coming soon</Badge>
                </div>
                <p className="max-w-md text-sm leading-6 text-muted-foreground">
                  Incident notifications are not available yet.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
