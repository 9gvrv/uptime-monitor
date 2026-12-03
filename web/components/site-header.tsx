import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link href="/" className="brand" aria-label="Uptime Monitor home">
          <BrandMark className="brand-mark" />
          <span>Uptime Monitor</span>
        </Link>

        <nav className="header-nav" aria-label="Main navigation">
          <Link href="/#how-it-works" className="nav-link nav-link--how">
            How it works
          </Link>
          <Link href="/login" className="nav-link">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-primary">
            Create account
          </Link>
        </nav>
      </div>
    </header>
  );
}
