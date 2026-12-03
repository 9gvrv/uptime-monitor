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
      <section
        aria-labelledby="hero-title"
        className="hero-grid border-b border-border px-4 py-12 lg:px-6"
      >
        <div className="flex w-full flex-col gap-8">
          <div className="flex max-w-3xl flex-col gap-4">
            <h1
              className="text-2xl font-semibold tracking-tight"
              id="hero-title"
            >
              Website monitoring without the noise
              <span className="text-primary">.</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Check a URL once, then track availability, response time, and
              certificate expiry over time.
            </p>
          </div>
          <TryItCard />
        </div>
      </section>
      <HowItWorks />
      <Features />
      <ProductPreview />
      <CertificateSpotlight />
      <Faq />
      <FinalCta />
    </>
  );
}
