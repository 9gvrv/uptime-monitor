import Link from "next/link";
import { CertificateSpotlight } from "@/components/public/certificate-spotlight";
import { Faq } from "@/components/public/faq";
import { FinalCta } from "@/components/public/final-cta";
import { Features } from "@/components/public/features";
import { HowItWorks } from "@/components/public/how-it-works";
import { ProductPreview } from "@/components/public/product-preview";
import { TryItCard } from "@/components/public/try-it-card";

export default function LandingPage() {
  return (
    <>
      <div className="marketing-atmosphere relative isolate">
        <section
          aria-labelledby="hero-title"
          className="mx-auto flex w-full max-w-[1400px] flex-col items-center gap-6 px-4 pb-7 pt-24 text-center sm:px-8 md:gap-7 md:pb-10 md:pt-32 lg:px-12"
        >
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            href="#features"
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-status-up"
            />
            TLS certificate expiry monitoring
          </Link>
          <h1
            className="mx-auto max-w-4xl text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-6xl lg:text-7xl"
            id="hero-title"
          >
            <span className="block">Website monitoring</span>
            <span className="block text-primary">without the noise.</span>
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground md:text-xl">
            Check a URL once, then track availability, response time, and
            certificate expiry over time.
          </p>
          <div className="w-full pt-2">
            <TryItCard />
          </div>
        </section>
        <ProductPreview />
      </div>
      <HowItWorks />
      <Features />
      <CertificateSpotlight />
      <Faq />
      <FinalCta />
    </>
  );
}
