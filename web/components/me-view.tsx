"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError, fetchCurrentUser, type CurrentUser } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";

function formatJoined(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(date);
}

export function MeView() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    let active = true;

    fetchCurrentUser(token)
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (
          cause instanceof ApiError &&
          [401, 403, 404].includes(cause.status)
        ) {
          clearToken();
          router.replace("/login");
          return;
        }
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not load your account. Try again.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey, router]);

  const handleLogout = useCallback(() => {
    clearToken();
    router.replace("/");
  }, [router]);

  const handleRetry = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  return (
    <main id="main">
      <div className="wrap account-shell">
        {loading ? (
          <p aria-live="polite">Loading your account…</p>
        ) : error ? (
          <div>
            <h1>Your account</h1>
            <p className="form-status" role="alert">
              {error}
            </p>
            <div className="account-actions">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={handleRetry}
              >
                Try again
              </button>
              <Link href="/login" className="btn btn-primary">
                Sign in again
              </Link>
            </div>
          </div>
        ) : user ? (
          <div className="account-grid">
            <div>
              <h1>Your account</h1>
              <p className="section-lead">
                You are signed in. Here is the account the API returned.
              </p>
              <div className="account-actions">
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </div>
            </div>

            <div>
              <dl className="account-details">
                <div className="account-row">
                  <dt>Email</dt>
                  <dd className="mono">{user.email}</dd>
                </div>
                <div className="account-row">
                  <dt>Joined</dt>
                  <dd>{formatJoined(user.createdAt)}</dd>
                </div>
                <div className="account-row">
                  <dt>Email verification</dt>
                  <dd>
                    {user.emailVerified || Boolean(user.emailVerifiedAt)
                      ? "Verified"
                      : "Not verified"}
                  </dd>
                </div>
              </dl>

              <p className="account-note">
                <strong>What is next.</strong> Email verification and the monitor
                dashboard are coming next.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
