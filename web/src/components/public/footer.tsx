import { Activity } from "lucide-react";
import Link from "next/link";
import { siteConfig } from "@/config/site";

export function PublicFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-8 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <Link
              className="inline-flex w-fit items-center gap-2 text-sm font-semibold"
              href="/"
            >
              <Activity aria-hidden="true" className="size-4 text-foreground" />
              {siteConfig.name}
            </Link>
            <p className="text-xs text-muted-foreground">{siteConfig.tagline}</p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-4">
            {siteConfig.navigation.map((item) => (
              <Link
                className="text-xs text-muted-foreground hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
            <Link
              className="text-xs text-muted-foreground hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="/login"
            >
              Log in
            </Link>
          </nav>
        </div>
        <p className="border-t border-border pt-4 text-xs text-muted-foreground">
          © {siteConfig.name}
        </p>
      </div>
    </footer>
  );
}
