"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CircleAlert,
  LogOut,
  Menu,
  MoreHorizontal,
  SunMoon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ThemeMenuItems } from "@/components/theme-toggle";
import { getSessionUser } from "@/lib/monitors/api";
import { queryKeys } from "@/lib/monitors/query-keys";
import type { User } from "@/lib/monitors/schemas";

const navItems = [
  { href: "/dashboard", label: "Monitoring", icon: Activity },
  { href: "/incidents", label: "Incidents", icon: CircleAlert },
] as const;

function getInitials(email: string | undefined) {
  if (!email) return "--";
  const name = email.split("@")[0] ?? email;
  const parts = name.split(/[._+-]/).filter(Boolean);
  return (parts.length > 1
    ? `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`
    : name.slice(0, 2)
  ).toUpperCase();
}

function Wordmark() {
  return (
    <Link
      className="flex min-w-0 items-center gap-2.5 rounded-lg text-sm font-semibold tracking-tight text-sidebar-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
      href="/dashboard"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-primary">
        <Activity aria-hidden="true" className="size-4" />
      </span>
      <span className="truncate">{siteConfig.name}</span>
    </Link>
  );
}

function SidebarNavigation({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-1">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50 ${
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
            }`}
            href={href}
            key={href}
            onClick={onNavigate}
          >
            <Icon
              aria-hidden="true"
              className={`size-4 ${active ? "text-sidebar-primary" : ""}`}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function AccountMenu({
  user,
  compact = false,
}: {
  user?: User;
  compact?: boolean;
}) {
  const email = user?.email;
  const router = useRouter();

  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) return;
      router.replace("/login");
      router.refresh();
    } catch {
      router.refresh();
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={email ? `Account: ${email}` : "Account menu"}
          className={compact ? "size-9 px-0" : "h-auto w-full justify-start gap-3 px-2 py-2"}
          size={compact ? "icon" : "default"}
          variant="ghost"
        >
          <Avatar className="size-8 border border-sidebar-border">
            <AvatarFallback>{getInitials(email)}</AvatarFallback>
          </Avatar>
          {!compact && (
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-xs font-medium text-sidebar-foreground">
                {email ?? "Account"}
              </span>
              <span className="block text-xs text-muted-foreground">
                Account settings
              </span>
            </span>
          )}
          {compact ? null : (
            <MoreHorizontal
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64"
        side={compact ? "bottom" : "top"}
        sideOffset={8}
      >
        <DropdownMenuLabel className="max-w-60 truncate">
          {email ?? "Account"}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SunMoon aria-hidden="true" />
            Theme
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-36">
            <ThemeMenuItems />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void signOut();
          }}
        >
          <LogOut aria-hidden="true" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser: User;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { data: user = initialUser } = useQuery({
    queryKey: queryKeys.session,
    queryFn: getSessionUser,
    initialData: initialUser,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    if (user && !user.emailVerified) router.replace("/verify-email");
  }, [router, user]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar min-[1024px]:flex">
        <div className="px-5 pt-5 pb-8">
          <Wordmark />
        </div>
        <div className="px-3">
          <SidebarNavigation pathname={pathname} />
        </div>
        <div className="mt-auto border-t border-sidebar-border p-3">
          <AccountMenu user={user} />
        </div>
      </aside>

      <div className="min-h-screen min-[1024px]:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background px-4 min-[1024px]:hidden">
          <div className="flex items-center gap-3">
            <Sheet onOpenChange={setDrawerOpen} open={drawerOpen}>
              <SheetTrigger asChild>
                <Button aria-label="Open navigation" size="icon" variant="ghost">
                  <Menu aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                className="w-[min(320px,85vw)] gap-0 p-0 sm:max-w-md"
                side="left"
              >
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <div className="border-b border-sidebar-border px-5 py-5">
                  <Wordmark />
                </div>
                <div className="p-3">
                  <SidebarNavigation
                    onNavigate={() => setDrawerOpen(false)}
                    pathname={pathname}
                  />
                </div>
              </SheetContent>
            </Sheet>
            <Wordmark />
          </div>
          <AccountMenu compact user={user} />
        </header>

        <main className="min-w-0 px-4 py-5 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
