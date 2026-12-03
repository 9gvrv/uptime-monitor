"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleX,
  Globe2,
  LoaderCircle,
} from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_CHECK_INTERVAL_SECONDS, formatInterval } from "@/config/site";
import { tryCheck, type CheckResult } from "@/lib/api/check";
import { ApiError } from "@/lib/api/request";

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function hasNoCredentials(value: string): boolean {
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

const checkUrlSchema = z
  .string()
  .url("Enter a valid website address.")
  .max(2048, "The address must be 2,048 characters or fewer.")
  .refine(isHttpUrl, "Use an http or https address.")
  .refine(hasNoCredentials, "Remove any username or password from the address.");

const failureCopy: Record<NonNullable<CheckResult["error"]>["type"], string> = {
  invalid_url: "This address is not valid.",
  blocked_host: "This destination is not available for public checks.",
  dns_failure: "The domain could not be found.",
  timeout: "The site did not respond before the check timed out.",
  network_error: "The site could not be reached.",
  too_many_redirects: "The site redirected too many times.",
  unexpected_status: "The site returned an unexpected HTTP status.",
};

const matchingErrorTerms: Record<
  NonNullable<CheckResult["error"]>["type"],
  string[]
> = {
  invalid_url: ["url", "address"],
  blocked_host: ["blocked", "private", "public check"],
  dns_failure: ["domain", "dns", "resolve", "enotfound"],
  timeout: ["timeout", "timed out"],
  network_error: ["network", "connect", "connection"],
  too_many_redirects: ["redirect"],
  unexpected_status: ["status", "http"],
};

function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
}

function errorMessage(result: CheckResult): string {
  if (!result.error) {
    return "The site did not return a healthy response.";
  }

  const detail = result.error.message.trim();
  const isAlreadySpecific = matchingErrorTerms[result.error.type].some((term) =>
    detail.toLowerCase().includes(term),
  );

  if (!detail || isAlreadySpecific) {
    return detail || failureCopy[result.error.type];
  }

  return `${failureCopy[result.error.type]} ${detail}`;
}

function statusBadge(result: CheckResult) {
  if (result.status === "up") {
    return (
      <Badge variant="status-up">
        <CheckCircle2 aria-hidden="true" />
        Up
      </Badge>
    );
  }

  if (result.status === "degraded") {
    return (
      <Badge variant="status-paused">
        <AlertTriangle aria-hidden="true" />
        Degraded
      </Badge>
    );
  }

  return (
    <Badge variant="status-down">
      <CircleX aria-hidden="true" />
      Down
    </Badge>
  );
}

function statusSentence(result: CheckResult): string {
  if (result.status === "up") {
    return "The website responded successfully.";
  }

  if (result.status === "degraded") {
    return "The website responded, but the check was degraded.";
  }

  return "The check did not receive a healthy response.";
}

function StatCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-28 min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function CheckResultPanel({ result }: { result: CheckResult }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="break-all font-mono text-xs text-muted-foreground">
        {result.finalUrl ?? result.url}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Status">
          <div className="flex flex-col items-start gap-2">
            {statusBadge(result)}
            <p className="text-xs text-muted-foreground">
              {statusSentence(result)}
            </p>
          </div>
        </StatCard>
        <StatCard
          label={result.statusCode === null ? "Failed after" : "Response time"}
        >
          <p className="font-mono text-2xl font-medium tabular-nums tracking-tight">
            {result.timings.totalMs} <span className="text-sm">ms</span>
          </p>
        </StatCard>
        <StatCard label="HTTP status">
          <p className="font-mono text-2xl font-medium tabular-nums tracking-tight">
            {result.statusCode === null ? "No response" : result.statusCode}
          </p>
        </StatCard>
        <StatCard label="Checked">
          <p className="font-mono text-sm tabular-nums">
            {new Date(result.checkedAt).toLocaleString()}
          </p>
        </StatCard>
      </div>
      {result.error ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">{errorMessage(result)}</p>
        </div>
      ) : null}
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div aria-label="Website check loading" className="flex flex-col gap-3" role="status">
      <Skeleton className="h-4 w-2/3" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className="flex min-h-28 flex-col gap-3 rounded-xl border border-border bg-card p-4"
            key={index}
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-16 rounded-xl" />
    </div>
  );
}

export function TryItCard() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError("");
    setRequestError("");

    const normalizedUrl = normalizeUrl(url);
    const parsedUrl = checkUrlSchema.safeParse(normalizedUrl);
    if (!parsedUrl.success) {
      setFieldError(parsedUrl.error.issues[0]?.message ?? "Enter a valid URL.");
      inputRef.current?.focus();
      return;
    }

    setUrl(normalizedUrl);
    setLoading(true);
    setResult(null);

    try {
      setResult(await tryCheck(parsedUrl.data));
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 429) {
        setRequestError(
          "We have run a lot of checks from this connection. Try again in a bit.",
        );
      } else if (error instanceof ApiError && error.statusCode === 400) {
        setRequestError(
          "That address could not be checked. Use a public http or https URL.",
        );
      } else if (error instanceof ApiError && error.statusCode === 0) {
        setRequestError(
          error.message.includes("timed out")
            ? error.message
            : "Could not reach the check service. Check your connection or CORS settings.",
        );
      } else if (error instanceof ApiError) {
        setRequestError(error.message);
      } else {
        setRequestError("The check could not be completed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4">
      <p className="text-sm text-muted-foreground">Try it out</p>
      <form className="w-full max-w-2xl" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="try-url">
          Website URL
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5 transition-shadow focus-within:ring-2 focus-within:ring-ring/50">
          <Globe2
            aria-hidden="true"
            className="ml-2 size-4 shrink-0 text-muted-foreground"
          />
          <Input
            aria-describedby={fieldError ? "try-url-error" : undefined}
            aria-invalid={Boolean(fieldError)}
            autoComplete="url"
            className="h-11 border-0 bg-transparent px-2 text-sm shadow-none focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
            id="try-url"
            inputMode="url"
            onChange={(event) => {
              setUrl(event.target.value);
              setFieldError("");
              setRequestError("");
            }}
            placeholder="example.com"
            ref={inputRef}
            value={url}
          />
          <Button className="h-11 rounded-lg px-5" disabled={loading} type="submit">
            {loading ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : null}
            {loading ? "Checking" : "Check"}
          </Button>
        </div>
        {fieldError ? (
          <p
            className="mt-2 text-left text-sm text-destructive"
            id="try-url-error"
            role="alert"
          >
            {fieldError}
          </p>
        ) : null}
      </form>
      <p className="text-center text-sm text-muted-foreground">
        No account needed. Nothing is saved.
      </p>

      {requestError ? (
        <p className="w-full max-w-2xl text-center text-sm text-destructive" role="alert">
          {requestError}
        </p>
      ) : null}

      <div
        aria-busy={loading}
        aria-live="polite"
        className="w-full"
      >
        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-150">
            <CheckResultPanel result={result} />
          </div>
        ) : null}
      </div>

      {result ? (
        <div className="flex w-full flex-col items-start justify-between gap-4 rounded-xl bg-muted/40 p-4 sm:flex-row sm:items-center">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Want this checked automatically? Monitors run every {formatInterval(DEFAULT_CHECK_INTERVAL_SECONDS)} by default, with history and certificate expiry.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild>
              <Link href="/signup">Sign up</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
