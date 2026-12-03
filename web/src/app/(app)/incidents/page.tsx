import { BellRing } from "lucide-react";

export default function IncidentsPage() {
  return (
    <section
      aria-labelledby="incidents-title"
      className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center px-4 text-center"
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
        <BellRing aria-hidden="true" className="size-5" />
      </div>
      <h1
        className="text-2xl font-semibold tracking-tight"
        id="incidents-title"
      >
        No incidents yet<span className="text-primary">.</span>
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Incident history will appear here once alerts are available.
      </p>
    </section>
  );
}
