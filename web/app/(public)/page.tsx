import Link from "next/link";
import { CheckWidget } from "@/components/check-widget";

export default function Home() {
  return (
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow-line">Free one-off URL check</p>
            <h1 id="hero-title">Uptime checks for the sites you run</h1>
            <p className="hero-lead">
              Enter a URL to see whether it responds, how fast it answered, and where
              it redirected. No account needed for a single check.
            </p>
            <p className="hero-fact">
              <strong>Every check returns status, HTTP code, TTFB and redirects.</strong>{" "}
              Run one now, right here on the page.
            </p>
          </div>

          <CheckWidget />
        </div>
      </section>

      <section className="section section-alt" id="how-it-works" aria-labelledby="how-title">
        <div className="wrap">
          <h2 id="how-title">How a check runs</h2>
          <p className="section-lead">
            The same request path backs every check, whether you try a URL here or
            run one from your own tools later.
          </p>

          <ol className="steps">
            <li className="step">
              <span className="step-index mono">01</span>
              <h3>Enter a URL</h3>
              <p>
                Give us a public http or https address. Private hosts are not
                checked.
              </p>
            </li>
            <li className="step">
              <span className="step-index mono">02</span>
              <h3>The Worker fetches it</h3>
              <p>
                It follows redirects, times the response and records the final HTTP
                status.
              </p>
            </li>
            <li className="step">
              <span className="step-index mono">03</span>
              <h3>You read the result</h3>
              <p>
                Status, timing and any error arrive together, in one response on
                this page.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section className="section section-deep" aria-labelledby="response-title">
        <div className="wrap response-grid">
          <div>
            <h2 id="response-title">What the check returns</h2>
            <p className="section-lead">
              Each result uses the same fields, so a slow or failed check is as
              readable as a healthy one.
            </p>
          </div>

          <dl className="field-list">
            <div className="field-row">
              <dt className="mono">status</dt>
              <dd>up, degraded or down</dd>
            </div>
            <div className="field-row">
              <dt className="mono">statusCode</dt>
              <dd>The final HTTP status, when one was received</dd>
            </div>
            <div className="field-row">
              <dt className="mono">timings</dt>
              <dd>Total time and time to first byte, in milliseconds</dd>
            </div>
            <div className="field-row">
              <dt className="mono">finalUrl, redirectCount</dt>
              <dd>Where the request ended and how many hops it took</dd>
            </div>
            <div className="field-row">
              <dt className="mono">error</dt>
              <dd>A type and message when the check could not complete</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section" aria-labelledby="account-title">
        <div className="wrap cta-grid">
          <div>
            <h2 id="account-title">Accounts are ready</h2>
            <p className="cta-note">
              Create an account to see your profile. Saved monitors, incident
              history and email verification are still being built.
            </p>
          </div>
          <div className="cta-actions">
            <Link href="/signup" className="btn btn-primary">
              Create account
            </Link>
            <Link href="/login" className="btn btn-secondary">
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
