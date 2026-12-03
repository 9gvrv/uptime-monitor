import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  DEFAULT_CHECK_INTERVAL_SECONDS,
  MAX_CHECK_INTERVAL_SECONDS,
  MIN_CHECK_INTERVAL_SECONDS,
  formatInterval,
} from "@/config/site";

const questions = [
  {
    question: "Which sites can I monitor?",
    answer:
      "Monitors accept public HTTP and HTTPS URLs. Local and private hosts are blocked. The one-time Try it check is public; creating monitors or groups requires an account with a verified email.",
  },
  {
    question: "How often can checks run?",
    answer: `Monitors are checked every ${formatInterval(DEFAULT_CHECK_INTERVAL_SECONDS)} by default. Choose an interval from ${formatInterval(MIN_CHECK_INTERVAL_SECONDS)} to ${formatInterval(MAX_CHECK_INTERVAL_SECONDS)} and configure a timeout for each monitor.`,
  },
  {
    question: "What does degraded mean?",
    answer:
      "A successful HTTP response that takes longer than three seconds is marked degraded. Unexpected HTTP statuses and connection failures are marked down.",
  },
  {
    question: "Does Try it save my result?",
    answer:
      "No. Try it returns a single result without adding it to saved history. Create a monitor to keep a record of ongoing checks.",
  },
  {
    question: "How are TLS certificates checked?",
    answer:
      "Enabled HTTPS monitors receive a certificate check once a day. The app shows an expiry warning when a certificate is within 30 days of expiring.",
  },
  {
    question: "Are incident alerts available?",
    answer:
      "Not yet. Incident alerts are marked as coming soon; current monitoring results are available in the app.",
  },
];

export function Faq() {
  return (
    <section
      aria-labelledby="faq-title"
      className="mx-auto w-full max-w-[1400px] px-4 py-20 sm:px-8 md:py-28 lg:px-12"
      id="faq"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-10">
        <header className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">Answers and details</p>
          <h2
            className="text-3xl font-semibold tracking-tight md:text-4xl"
            id="faq-title"
          >
            Frequently asked questions
          </h2>
          <p className="max-w-2xl text-muted-foreground">
            Straight answers about checks, history, and account requirements.
          </p>
        </header>
        <Accordion collapsible type="single">
          {questions.map((item, index) => (
            <AccordionItem key={item.question} value={`question-${index + 1}`}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent>
                <p>{item.answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
