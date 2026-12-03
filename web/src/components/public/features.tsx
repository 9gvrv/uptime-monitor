import {
  Activity,
  BellRing,
  FolderTree,
  Globe2,
  History,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  {
    icon: Globe2,
    title: "HTTP and HTTPS checks",
    description:
      "Monitor public URLs on an interval from 30 seconds to 24 hours, with a configurable timeout.",
  },
  {
    icon: Activity,
    title: "Response-time metrics",
    description:
      "See response timing and a rolling uptime percentage based on the last 24 hours of checks.",
  },
  {
    icon: History,
    title: "Check history",
    description:
      "Review individual results and filter history by up, down, or degraded status.",
  },
  {
    icon: ShieldCheck,
    title: "TLS certificate monitoring",
    description:
      "Check HTTPS certificates and see a warning when expiry is within 30 days.",
  },
  {
    icon: FolderTree,
    title: "Monitor groups",
    description:
      "Organize related monitors into groups and keep the list easier to scan.",
  },
  {
    icon: MailCheck,
    title: "Verified accounts",
    description:
      "Verify your email before creating or managing monitors and groups.",
  },
];

export function Features() {
  return (
    <section
      aria-labelledby="features-title"
      className="border-b border-border px-4 py-12 lg:px-6"
      id="features"
    >
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-medium" id="features-title">
            What you can monitor
          </h2>
          <p className="text-sm text-muted-foreground">
            The essentials for understanding availability and response behavior.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {features.map(({ icon: Icon, title, description }) => (
            <Card key={title}>
              <CardContent className="flex h-full flex-col gap-3 pt-5">
                <Icon
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <h3 className="text-sm font-medium">{title}</h3>
                <p className="text-sm text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          ))}
          <Card>
            <CardContent className="flex h-full flex-col gap-3 pt-5">
              <BellRing
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Incident alerts</h3>
                <Badge variant="outline">Coming soon</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Incident notifications are not available yet.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
