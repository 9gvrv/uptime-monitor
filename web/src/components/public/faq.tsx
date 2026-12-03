import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const questions = [
  {
    question: "Which sites can I monitor?",
    answer:
      "Monitors accept public HTTP and HTTPS URLs. Local and private hosts are blocked. The one-time Try it check is public; creating monitors or groups requires an account with a verified email.",
  },
  {
    question: "How often can checks run?",
    answer:
      "Choose an interval from 30 seconds to 24 hours and configure a timeout for each monitor.",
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
      className="border-b border-border px-4 py-12 lg:px-6"
      id="faq"
    >
      <div className="grid w-full gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-medium" id="faq-title">
            Frequently asked questions
          </h2>
          <p className="text-sm text-muted-foreground">
            Straight answers about checks, history, and account requirements.
          </p>
        </div>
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
