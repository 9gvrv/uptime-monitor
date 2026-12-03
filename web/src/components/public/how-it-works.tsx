const steps = [
  {
    number: "01",
    title: "Add a URL",
    description:
      "Choose a public HTTP or HTTPS address and set an interval from 30 seconds to 24 hours.",
  },
  {
    number: "02",
    title: "Checks run on schedule",
    description:
      "Each check records availability, response timing, and any HTTP or network error.",
  },
  {
    number: "03",
    title: "Review the history",
    description:
      "See recent check results, response-time metrics, and the monitor’s 24-hour uptime.",
  },
];

export function HowItWorks() {
  return (
    <section
      aria-labelledby="how-it-works-title"
      className="border-b border-border px-4 py-12 lg:px-6"
      id="how-it-works"
    >
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-medium" id="how-it-works-title">
            How it works
          </h2>
          <p className="text-sm text-muted-foreground">
            A simple path from a URL to a useful check history.
          </p>
        </div>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <li
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
              key={step.number}
            >
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {step.number}
              </span>
              <h3 className="text-sm font-medium">{step.title}</h3>
              <p className="text-sm text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
