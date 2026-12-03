import Link from "next/link";

/** Shown when the Worker returns 403 because the account is not verified. */
export function VerificationNotice() {
  return (
    <div className="app-panel" role="alert">
      <h2>Verify your email to see monitors</h2>
      <p>
        The Worker blocks monitor data until your email address is verified.
        Verification setup is coming next.
      </p>
      <div className="app-panel-actions">
        <Link href="/me" className="btn btn-secondary">
          View account
        </Link>
      </div>
    </div>
  );
}
