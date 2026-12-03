"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { VerificationNotice } from "@/components/verification-notice";
import {
  ApiError,
  createMonitor,
  isEmailUnverified,
  isUnauthorized,
  parseApiError,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";

type FieldErrors = Record<string, string>;

function validate(values: {
  name: string;
  url: string;
  interval: string;
  timeout: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const url = values.url.trim();
  const interval = Number(values.interval);
  const timeout = Number(values.timeout);

  if (!name || name.length > 100) {
    errors.name = "Use a name between 1 and 100 characters.";
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      errors.url = "Only http and https URLs can be monitored.";
    }
  } catch {
    errors.url = "Enter a full URL, starting with https://.";
  }
  if (url.length > 2048) {
    errors.url = "The URL must be 2048 characters or fewer.";
  }

  if (!Number.isInteger(interval) || interval < 30 || interval > 86400) {
    errors.intervalSeconds = "Use a whole number of seconds from 30 to 86400.";
  }
  if (!Number.isInteger(timeout) || timeout < 100 || timeout > 60000) {
    errors.timeoutMs = "Use a whole number of milliseconds from 100 to 60000.";
  }

  return errors;
}

export function NewMonitorForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [interval, setInterval] = useState("300");
  const [timeout, setTimeoutValue] = useState("5000");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (Object.keys(fieldErrors).length > 0) {
      formRef.current
        ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
        ?.focus();
    }
  }, [fieldErrors]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const localErrors = validate({ name, url, interval, timeout });
    setFieldErrors(localErrors);
    setFormError(null);
    if (Object.keys(localErrors).length > 0) return;

    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    setPending(true);
    try {
      await createMonitor(token, {
        name: name.trim(),
        url: url.trim(),
        intervalSeconds: Number(interval),
        timeoutMs: Number(timeout),
      });
      router.push("/dashboard");
    } catch (cause) {
      if (isUnauthorized(cause)) {
        clearToken();
        router.replace("/login");
        return;
      }
      if (isEmailUnverified(cause)) {
        setVerificationRequired(true);
        return;
      }
      if (cause instanceof ApiError) {
        const parsed = parseApiError(cause);
        setFieldErrors(parsed.fields);
        setFormError(
          cause.status === 409
            ? "A monitor with this URL already exists. Use a different URL or return to the dashboard."
            : parsed.general.length > 0
              ? parsed.general.join(" ")
              : Object.keys(parsed.fields).length > 0
                ? "Check the highlighted fields and try again."
                : cause.message,
        );
      } else {
        setFormError("Could not add the monitor. Try again in a moment.");
      }
    } finally {
      setPending(false);
    }
  }

  if (verificationRequired) {
    return (
      <>
        <div className="app-page-head">
          <div>
            <h1>Add a monitor</h1>
          </div>
        </div>
        <VerificationNotice />
      </>
    );
  }

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1>Add a monitor</h1>
          <p>
            Give it a name and a public URL. The Worker checks it on the
            schedule you set below.
          </p>
        </div>
        <Link href="/dashboard" className="btn btn-secondary">
          Back to monitors
        </Link>
      </div>

      <form className="app-form" onSubmit={handleSubmit} noValidate ref={formRef}>
        <div>
          <label className="field-label" htmlFor="monitor-name">
            Name
          </label>
          <input
            className="field-input"
            id="monitor-name"
            name="name"
            type="text"
            autoComplete="off"
            maxLength={100}
            placeholder="Production site…"
            value={name}
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "monitor-name-error" : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {fieldErrors.name ? (
            <p className="form-error" id="monitor-name-error">
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label className="field-label" htmlFor="monitor-url">
            URL
          </label>
          <input
            className="field-input mono"
            id="monitor-url"
            name="url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com…"
            value={url}
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.url)}
            aria-describedby={fieldErrors.url ? "monitor-url-error" : undefined}
            onChange={(event) => setUrl(event.target.value)}
          />
          {fieldErrors.url ? (
            <p className="form-error" id="monitor-url-error">
              {fieldErrors.url}
            </p>
          ) : null}
        </div>

        <div className="app-form-row">
          <div>
            <label className="field-label" htmlFor="monitor-interval">
              Check interval, seconds
            </label>
            <input
              className="field-input mono"
              id="monitor-interval"
              name="intervalSeconds"
              type="number"
              inputMode="numeric"
              min={30}
              max={86400}
              step={1}
              value={interval}
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.intervalSeconds)}
              aria-describedby={
                fieldErrors.intervalSeconds ? "monitor-interval-error" : undefined
              }
              onChange={(event) => setInterval(event.target.value)}
            />
            {fieldErrors.intervalSeconds ? (
              <p className="form-error" id="monitor-interval-error">
                {fieldErrors.intervalSeconds}
              </p>
            ) : null}
          </div>

          <div>
            <label className="field-label" htmlFor="monitor-timeout">
              Timeout, milliseconds
            </label>
            <input
              className="field-input mono"
              id="monitor-timeout"
              name="timeoutMs"
              type="number"
              inputMode="numeric"
              min={100}
              max={60000}
              step={1}
              value={timeout}
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.timeoutMs)}
              aria-describedby={
                fieldErrors.timeoutMs ? "monitor-timeout-error" : undefined
              }
              onChange={(event) => setTimeoutValue(event.target.value)}
            />
            {fieldErrors.timeoutMs ? (
              <p className="form-error" id="monitor-timeout-error">
                {fieldErrors.timeoutMs}
              </p>
            ) : null}
          </div>
        </div>

        <p className="field-hint">
          Defaults are 300 seconds between checks and a 5000 millisecond
          timeout.
        </p>

        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Adding monitor…
            </>
          ) : (
            "Add monitor"
          )}
        </button>

        {formError ? (
          <p className="form-status" role="alert">
            {formError}
          </p>
        ) : null}
      </form>
    </>
  );
}
