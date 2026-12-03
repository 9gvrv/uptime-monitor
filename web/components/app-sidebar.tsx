"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { clearToken } from "@/lib/auth";

type IconName = "dashboard" | "plus" | "user";

function NavIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
      </>
    ),
  };

  return (
    <svg
      className="app-nav-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

const workspace: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  {
    href: "/dashboard/monitors/new",
    label: "Add monitor",
    icon: "plus",
  },
];

const account: NavItem[] = [{ href: "/me", label: "Account", icon: "user" }];

export function AppSidebar({
  open,
  onNavigate,
}: {
  open: boolean;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const renderItem = (item: NavItem) => {
    const active = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        className="app-nav-link"
        aria-current={active ? "page" : undefined}
        onClick={onNavigate}
      >
        <NavIcon name={item.icon} />
        {item.label}
      </Link>
    );
  };

  return (
    <aside className="app-sidebar" id="app-sidebar" data-open={open}>
      <div className="app-sidebar-brand">
        <Link href="/" className="brand" onClick={onNavigate}>
          <BrandMark className="brand-mark" />
          <span>Uptime Monitor</span>
        </Link>
      </div>

      <nav aria-label="App navigation">
        <p className="app-nav-label">Workspace</p>
        <div className="app-nav-group">{workspace.map(renderItem)}</div>

        <p className="app-nav-label">Account</p>
        <div className="app-nav-group">{account.map(renderItem)}</div>
      </nav>

      <div className="app-sidebar-foot">
        <button
          className="btn btn-secondary btn-full"
          type="button"
          onClick={() => {
            clearToken();
            router.replace("/");
          }}
        >
          Log out
        </button>
      </div>
    </aside>
  );
}
