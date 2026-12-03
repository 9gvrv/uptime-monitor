import {
  DEFAULT_CHECK_INTERVAL_SECONDS,
  MAX_CHECK_INTERVAL_SECONDS,
  MIN_CHECK_INTERVAL_SECONDS,
  formatInterval,
} from "@/config/site";

const steps = [
  {
    number: "01",
    title: "Add a URL",
    description: `Choose a public HTTP or HTTPS address and set an interval from ${formatInterval(MIN_CHECK_INTERVAL_SECONDS)} to ${formatInterval(MAX_CHECK_INTERVAL_SECONDS)}.`,
  },
  {
    number: "02",
    title: "Checks run on schedule",
    description: `Checks run every ${formatInterval(DEFAULT_CHECK_INTERVAL_SECONDS)} by default and record availability, response timing, and any HTTP or network error.`,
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
      className="mx-auto w-full max-w-[1400px] px-4 py-20 sm:px-8 md:py-28 lg:px-12"
      id="how-it-works"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-12">
        <header className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">A short process</p>
          <h2
            className="text-3xl font-semibold tracking-tight md:text-4xl"
            id="how-it-works-title"
          >
            How it works
          </h2>
          <p className="max-w-2xl text-muted-foreground">
            A simple path from a URL to a useful check history.
          </p>
        </header>
        <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((step) => (
            <li className="flex flex-col items-start gap-4" key={step.number}>
              <span className="font-mono text-sm tabular-nums text-muted-foreground">
                {step.number}
              </span>
              <h3 className="text-lg font-medium tracking-tight">
                {step.title}
              </h3>
              <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
