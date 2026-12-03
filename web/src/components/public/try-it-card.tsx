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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
  .refine(
    hasNoCredentials,
    "Remove any username or password from the address.",
  );

const examples = ["https://example.com", "https://github.com"];

const checkErrorCopy: Record<
  NonNullable<CheckResult["error"]>["type"],
  string
> = {
  invalid_url: "This address is not valid.",
  blocked_host: "This destination is not available for public checks.",
  dns_failure: "The domain could not be found.",
  timeout: "The site did not respond before the check timed out.",
  network_error: "The site could not be reached.",
  too_many_redirects: "The site redirected too many times.",
  unexpected_status: "The site returned an unexpected HTTP status.",
};

function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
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

function CheckResultPanel({ result }: { result: CheckResult }) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {statusBadge(result)}
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {result.statusCode === null
            ? "No HTTP response"
            : `HTTP ${result.statusCode}`}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">URL checked</span>
          <span className="break-all font-mono text-xs">
            {result.finalUrl ?? result.url}
          </span>
        </div>
        <div className="flex flex-col gap-1 sm:items-end">
          <span className="text-xs text-muted-foreground">Response time</span>
          <span className="font-mono text-sm tabular-nums">
            {result.timings.totalMs} ms
          </span>
          <span className="text-xs text-muted-foreground">
            Checked {new Date(result.checkedAt).toLocaleString()}
          </span>
        </div>
      </div>

      {result.error && (
        <div className="flex flex-col gap-1 border-t border-border pt-3">
          <p className="text-sm font-medium">
            {checkErrorCopy[result.error.type]}
          </p>
          <p className="text-xs text-muted-foreground">
            Check detail: {result.error.message}
          </p>
        </div>
      )}
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div
      aria-label="Website check loading"
      className="flex min-h-36 flex-col justify-center gap-4 rounded-lg border border-border bg-muted p-4"
      role="status"
    >
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-4 w-28" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-4 w-2/3" />
      </div>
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
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Try a website check</CardTitle>
        <CardDescription>
          Run one check now. The result is not saved.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="try-url">Website URL</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Globe2
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  aria-describedby={fieldError ? "try-url-error" : undefined}
                  aria-invalid={Boolean(fieldError)}
                  className="pl-9"
                  autoComplete="url"
                  id="try-url"
                  inputMode="url"
                  onChange={(event) => {
                    setUrl(event.target.value);
                    setFieldError("");
                    setRequestError("");
                  }}
                  placeholder="https://example.com"
                  ref={inputRef}
                  value={url}
                />
              </div>
              <Button className="sm:min-w-24" disabled={loading} type="submit">
                {loading ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : null}
                {loading ? "Checking" : "Check"}
              </Button>
            </div>
            {fieldError && (
              <p
                className="text-xs text-destructive"
                id="try-url-error"
                role="alert"
              >
                {fieldError}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">
              Try an example:
            </span>
            {examples.map((example) => (
              <Button
                className="font-mono"
                key={example}
                onClick={() => {
                  setUrl(example);
                  setFieldError("");
                  setRequestError("");
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                {example}
              </Button>
            ))}
          </div>
        </form>

        <div
          aria-busy={loading}
          aria-live="polite"
          className="min-h-36"
        >
          {loading ? (
            <ResultSkeleton />
          ) : result ? (
            <CheckResultPanel result={result} />
          ) : requestError ? (
            <div
              className="flex min-h-36 items-center rounded-lg border border-border bg-muted p-4"
              role="alert"
            >
              <p className="text-sm">{requestError}</p>
            </div>
          ) : (
            <div className="flex min-h-36 items-center rounded-lg border border-dashed border-border p-4">
              <p className="text-sm text-muted-foreground">
                Your check result will appear here.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
          <p className="text-sm text-muted-foreground">
            Results aren&apos;t saved. Want to monitor this URL continuously?
          </p>
          <Button asChild size="sm">
            <Link href="/signup">Sign up</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
