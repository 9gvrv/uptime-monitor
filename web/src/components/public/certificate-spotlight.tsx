import { CalendarClock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const details = [
  {
    title: "Checked daily",
    description: "Enabled HTTPS monitors receive a certificate check once a day.",
  },
  {
    title: "Expiry warnings",
    description: "See a warning when a certificate is within 30 days of expiry.",
  },
  {
    title: "Separate from availability",
    description: "Certificate health is tracked alongside HTTP check results.",
  },
];

export function CertificateSpotlight() {
  return (
    <section
      aria-labelledby="certificate-title"
      className="border-b border-border px-4 py-12 lg:px-6"
      id="certificates"
    >
      <div className="grid w-full gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-center">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
            <Badge variant="outline">TLS certificate monitoring</Badge>
          </div>
          <h2 className="text-base font-medium" id="certificate-title">
            Keep certificate expiry in view
            <span className="text-primary">.</span>
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Certificate checks add a separate view of HTTPS health, with daily
            checks and an expiry warning when a certificate is within 30 days
            of expiring.
          </p>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            {details.map((detail, index) => (
              <div
                className="flex items-start gap-3"
                key={detail.title}
              >
                {index === 0 ? (
                  <CalendarClock
                    aria-hidden="true"
                    className="mt-0.5 size-4 text-muted-foreground"
                  />
                ) : (
                  <ShieldCheck
                    aria-hidden="true"
                    className="mt-0.5 size-4 text-muted-foreground"
                  />
                )}
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium">{detail.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {detail.description}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
