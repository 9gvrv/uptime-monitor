"use client";

import { Activity, Menu } from "lucide-react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function PublicNavbar({
  signedIn,
  emailVerified,
}: {
  signedIn: boolean;
  emailVerified: boolean;
}) {
  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-[1400px] px-4 pt-3 sm:px-8 lg:px-12">
      <div className="flex min-h-14 items-center justify-between gap-4 rounded-xl border border-border bg-background/70 px-4 backdrop-blur sm:px-5">
        <Link
          aria-label={`${siteConfig.name} home`}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg text-sm font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href="/"
        >
          <Activity aria-hidden="true" className="size-4 text-foreground" />
          <span>{siteConfig.name}</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {siteConfig.navigation.map((item) => (
            <Link
              className="text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          {signedIn ? (
            <Button asChild>
              <Link href={emailVerified ? "/dashboard" : "/verify-email"}>
                {emailVerified ? "Dashboard" : "Verify email"}
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="outline">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <Sheet>
            <SheetTrigger asChild>
              <Button
                aria-label="Open navigation menu"
                size="icon"
                variant="outline"
              >
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent className="flex flex-col gap-6" side="right">
              <SheetHeader>
                <SheetTitle>{siteConfig.name}</SheetTitle>
                <SheetDescription>{siteConfig.tagline}</SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
                {siteConfig.navigation.map((item) => (
                  <Link
                    className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    href={item.href}
                    key={item.href}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
        <div className="mt-auto flex flex-col gap-2">
                {signedIn ? (
                  <Button asChild>
                    <Link href={emailVerified ? "/dashboard" : "/verify-email"}>
                      {emailVerified ? "Dashboard" : "Verify email"}
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline">
                      <Link href="/login">Log in</Link>
                    </Button>
                    <Button asChild>
                      <Link href="/signup">Sign up</Link>
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
