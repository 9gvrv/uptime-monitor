"use client";

import { type FormEvent, useRef, useState } from "react";
import { ApiError, checkUrl, type CheckResult } from "@/lib/api";
import { CheckResultView } from "@/components/check-result";

interface WidgetError {
  message: string;
  isInput: boolean;
}

export function CheckWidget() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [error, setError] = useState<WidgetError | null>(null);
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const input = url.trim();
    let parsed: URL;
    try {
      parsed = new URL(input);
    } catch {
      setResult(null);
      setError({
        message: "Enter a full URL, starting with https://.",
        isInput: true,
      });
      inputRef.current?.focus();
      return;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      setResult(null);
      setError({
        message: "Only http and https URLs can be checked.",
        isInput: true,
      });
      inputRef.current?.focus();
      return;
    }

    setPending(true);
    setResult(null);
    setError(null);

    try {
      setResult(await checkUrl(input));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 429) {
        setError({
          message: "Too many checks right now. Wait a moment, then try again.",
          isInput: false,
        });
      } else {
        setError({
          message:
            cause instanceof Error ? cause.message : "The check failed. Try again.",
          isInput: false,
        });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="check-panel" aria-labelledby="check-title">
      <div className="panel-head">
        <h2 className="panel-title" id="check-title">
          Try a URL
        </h2>
        <span className="panel-tag">Free · no account</span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <label className="field-label" htmlFor="check-url">
          Website URL
        </label>
        <div className="check-input-row">
          <input
            className="field-input"
            ref={inputRef}
            id="check-url"
            name="url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com…"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(error?.isInput)}
            aria-describedby={error ? "check-error" : "check-hint"}
          />
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Checking…" : "Check URL"}
          </button>
        </div>
        <p className="field-hint" id="check-hint">
          One-off check. Nothing is saved.
        </p>
        {error ? (
          <p className="form-error" id="check-error" role="alert">
            {error.message}
          </p>
        ) : null}
      </form>

      <div className="result-slot" aria-live="polite" aria-atomic="true">
        {result ? (
          <CheckResultView result={result} />
        ) : (
          <p className="result-empty">
            {pending ? "Running the check…" : "The result appears here."}
          </p>
        )}
      </div>
    </section>
  );
}
