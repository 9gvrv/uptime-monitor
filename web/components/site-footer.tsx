import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <BrandMark className="brand-mark" />
          <span>Uptime Monitor</span>
        </div>

        <nav className="footer-nav" aria-label="Footer navigation">
          <Link href="/">Home</Link>
          <Link href="/login">Sign in</Link>
          <Link href="/signup">Create account</Link>
        </nav>

        <p className="footer-copy">© 2026 Uptime Monitor</p>
      </div>
    </footer>
  );
}
