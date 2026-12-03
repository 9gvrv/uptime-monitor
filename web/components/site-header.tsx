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
            <span className="btn-label-long">Create account</span>
            <span className="btn-label-short">Sign up</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
