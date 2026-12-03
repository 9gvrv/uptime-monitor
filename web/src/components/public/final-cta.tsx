import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="px-4 py-12 lg:px-6">
      <Card className="w-full bg-muted">
        <CardContent className="flex flex-col justify-between gap-6 pt-5 sm:flex-row sm:items-center">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 className="text-base font-medium" id="final-cta-title">
              Start with one check
              <span className="text-primary">.</span>
            </h2>
            <p className="text-sm text-muted-foreground">
              Try a public URL now, or create an account to keep a monitor and
              its check history.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/signup">Sign up</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
