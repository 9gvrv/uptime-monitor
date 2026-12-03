import Link from "next/link";
import { Button } from "@/components/ui/button";

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-title"
      className="mx-auto flex w-full max-w-[1400px] flex-col items-center gap-6 px-4 py-20 text-center sm:px-8 md:py-28 lg:px-12"
    >
      <div className="flex max-w-2xl flex-col items-center gap-3">
        <p className="text-sm text-muted-foreground">Get started</p>
        <h2
          className="text-3xl font-semibold tracking-tight md:text-4xl"
          id="final-cta-title"
        >
          Start with one check.
        </h2>
        <p className="text-muted-foreground">
          Try a public URL now, or create an account to keep a monitor and its
          check history.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/signup">Sign up</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
    </section>
  );
}
