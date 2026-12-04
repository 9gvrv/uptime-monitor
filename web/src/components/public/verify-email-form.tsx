"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { ApiError, parseRetryAfterSeconds } from "@/lib/api/request";
import { safeInternalPath } from "@/lib/auth/session-routing";
import { verifyCodeSchema } from "@/lib/auth/validation";

const RESEND_COOLDOWN_MS = 60_000;

const routeSuccessSchema = z.object({
  success: z.literal(true),
  data: z.unknown(),
});

const routeFailureSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  errors: z.array(z.unknown()).default([]),
});

async function postAuthAction<T>(
  path: string,
  dataSchema: z.ZodType<T>,
  body?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const retryAfter = parseRetryAfterSeconds(response.headers.get("Retry-After"));
  const payload: unknown = await response.json().catch(() => null);
  const success = routeSuccessSchema.safeParse(payload);

  if (response.ok && success.success) {
    const data = dataSchema.safeParse(success.data.data);
    if (data.success) return data.data;
    throw new ApiError("The server returned unexpected data.", [], response.status);
  }

  const failure = routeFailureSchema.safeParse(payload);
  if (failure.success) {
    throw new ApiError(
      failure.data.message,
      failure.data.errors,
      response.status,
      retryAfter,
    );
  }
  throw new ApiError(
    "The request could not be completed.",
    [],
    response.status,
    retryAfter,
  );
}

function storageKeys(userId: number) {
  const prefix = `uptime-monitor:email-verification:${userId}`;
  return {
    lastRequested: `${prefix}:last-requested`,
    blockedUntil: `${prefix}:blocked-until`,
    failedAttempts: `${prefix}:failed-attempts`,
  };
}

function getSavedDeadline(userId: number) {
  try {
    const keys = storageKeys(userId);
    const lastRequestedAt = Number(sessionStorage.getItem(keys.lastRequested));
    const blockedUntil = Number(sessionStorage.getItem(keys.blockedUntil));
    const requestDeadline = Number.isFinite(lastRequestedAt)
      ? lastRequestedAt + RESEND_COOLDOWN_MS
      : 0;
    return Math.max(requestDeadline, Number.isFinite(blockedUntil) ? blockedUntil : 0);
  } catch {
    return 0;
  }
}

function saveRequestTimestamp(userId: number, timestamp: number) {
  try {
    sessionStorage.setItem(storageKeys(userId).lastRequested, String(timestamp));
  } catch {
    // The Worker still enforces the cooldown when browser storage is unavailable.
  }
}

function saveBlockedUntil(userId: number, timestamp: number) {
  try {
    sessionStorage.setItem(storageKeys(userId).blockedUntil, String(timestamp));
  } catch {
    // The server remains authoritative if browser storage is unavailable.
  }
}

function getFailedAttempts(userId: number) {
  try {
    const attempts = Number(sessionStorage.getItem(storageKeys(userId).failedAttempts));
    return Number.isInteger(attempts) ? Math.max(0, Math.min(5, attempts)) : 0;
  } catch {
    return 0;
  }
}

function saveFailedAttempts(userId: number, attempts: number) {
  try {
    sessionStorage.setItem(
      storageKeys(userId).failedAttempts,
      String(attempts),
    );
  } catch {
    // The Worker remains authoritative if browser storage is unavailable.
  }
}

function formatMaskedEmail(email: string) {
  return email || "your email address";
}

export function VerifyEmailForm({
  email,
  nextPath,
  showDevelopmentNotice,
  userId,
}: {
  email: string;
  nextPath: string | null;
  showDevelopmentNotice: boolean;
  userId: number;
}) {
  const router = useRouter();
  const autoRequestStarted = useRef(false);
  const verifyInFlight = useRef(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [formError, setFormError] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    "Checking whether a code can be sent…",
  );
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(0);
  const [pending, setPending] = useState(false);
  const [sendPending, setSendPending] = useState(true);
  const [codeWasRequested, setCodeWasRequested] = useState(false);
  const [automaticSendBlocked, setAutomaticSendBlocked] = useState(false);
  const [codeExhausted, setCodeExhausted] = useState(false);

  const cooldown = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  const requestCode = useCallback(
    async (automatic: boolean) => {
      setSendPending(true);
      setFormError("");
      try {
        await postAuthAction(
          "/api/auth/request-code",
          z.object({ requested: z.boolean() }),
        );
        const timestamp = Date.now();
        setNow(timestamp);
        saveRequestTimestamp(userId, timestamp);
        setCooldownUntil(timestamp + RESEND_COOLDOWN_MS);
        setCodeWasRequested(true);
        setAutomaticSendBlocked(false);
        setCodeExhausted(false);
        saveFailedAttempts(userId, 0);
        setStatusMessage(
          "If this address can receive mail, a code is on its way.",
        );
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 401) {
          router.replace("/login");
          router.refresh();
          return;
        }
        if (error instanceof ApiError && error.statusCode === 429) {
          const waitSeconds = error.retryAfterSeconds ?? 60;
          const deadline = Date.now() + waitSeconds * 1000;
          setNow(Date.now());
          saveBlockedUntil(userId, deadline);
          setCooldownUntil(deadline);
          setStatusMessage(
            "A code may have been requested recently. Please wait before trying again.",
          );
          setFormError(
            error.retryAfterSeconds === undefined
              ? "Too many requests. Please wait before requesting another code."
              : `Too many requests. Try again in ${waitSeconds} seconds.`,
          );
        } else {
          setStatusMessage(
            automatic
              ? "We couldn't request a code automatically."
              : "We couldn't request a code.",
          );
          setFormError(
            error instanceof ApiError
              ? error.message
              : automatic
                ? "We couldn't request a code automatically. Use Send code to try again."
                : "We couldn't request a code. Check your connection and try again.",
          );
        }
      } finally {
        setSendPending(false);
      }
    },
    [router, userId],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (autoRequestStarted.current) return;
    const timer = window.setTimeout(() => {
      if (autoRequestStarted.current) return;
      autoRequestStarted.current = true;

      const deadline = getSavedDeadline(userId);
      if (deadline > Date.now()) {
        const failedAttempts = getFailedAttempts(userId);
        setNow(Date.now());
        setCooldownUntil(deadline);
        setCodeWasRequested(true);
        setAutomaticSendBlocked(true);
        setCodeExhausted(failedAttempts >= 5);
        setStatusMessage(
          "A code was requested recently. If this address can receive mail, it is on its way.",
        );
        setSendPending(false);
        return;
      }

      void requestCode(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestCode, userId]);

  async function submitCode(value: string) {
    if (verifyInFlight.current) return;
    const parsed = verifyCodeSchema.safeParse({ code: value });
    if (!parsed.success) {
      setCodeError(parsed.error.issues[0]?.message ?? "Enter all six digits.");
      return;
    }

    verifyInFlight.current = true;
    setPending(true);
    setCodeError("");
    setFormError("");
    try {
      await postAuthAction(
        "/api/auth/verify",
        z.object({ emailVerified: z.literal(true) }),
        parsed.data,
      );
      const destination = safeInternalPath(nextPath) ?? "/dashboard";
      router.refresh();
      router.replace(destination);
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        router.replace("/login");
        router.refresh();
      } else if (error instanceof ApiError && error.statusCode === 400) {
        const failedAttempts = Math.min(5, getFailedAttempts(userId) + 1);
        saveFailedAttempts(userId, failedAttempts);
        setCodeExhausted(failedAttempts >= 5);
        setCodeError(
          failedAttempts >= 5
            ? "This code can no longer be used. Request a new code when the resend timer allows."
            : "We couldn't accept that code. It may be incorrect, expired, or already used. Request a new code if it no longer works.",
        );
      } else if (error instanceof ApiError && error.statusCode === 429) {
        setFormError(
          error.retryAfterSeconds === undefined
            ? "Too many verification attempts. Please wait before trying again."
            : `Too many verification attempts. Try again in ${error.retryAfterSeconds} seconds.`,
        );
      } else {
        setFormError(
          error instanceof ApiError
            ? error.message
            : "We couldn't verify your email. Check your connection and try again.",
        );
      }
      setCode("");
      window.requestAnimationFrame(() => {
        document.getElementById("verification-code")?.focus();
      });
    } finally {
      verifyInFlight.current = false;
      setPending(false);
    }
  }

  function onCodeChange(value: string) {
    setCode(value);
    setCodeError("");
    setFormError("");
    if (value.length === 6) void submitCode(value);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitCode(code);
  }

  const resendLabel = sendPending
    ? "Sending code"
    : cooldown > 0
      ? `${codeWasRequested && !automaticSendBlocked ? "Resend" : "Send code"} in ${cooldown}s`
      : automaticSendBlocked
        ? "Send code"
        : codeWasRequested
          ? "Resend code"
          : "Send code";

  return (
    <Card className="w-full">
      <CardHeader>
        <h1 className="text-2xl font-semibold tracking-tight">
          Verify your email<span className="text-primary">.</span>
        </h1>
        <CardDescription>
          Enter the six-digit code sent to {formatMaskedEmail(email)}.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
          {statusMessage}
        </p>

        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <div className="flex flex-col gap-3">
            <Label htmlFor="verification-code">Verification code</Label>
            <InputOTP
              aria-describedby={codeError ? "verification-code-error" : undefined}
              aria-invalid={Boolean(codeError)}
              autoComplete="one-time-code"
              autoFocus
              disabled={pending || codeExhausted}
              id="verification-code"
              maxLength={6}
              onChange={onCodeChange}
              pattern={REGEXP_ONLY_DIGITS}
              value={code}
            >
              <InputOTPGroup>
                {Array.from({ length: 6 }, (_, index) => (
                  <InputOTPSlot index={index} key={index} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <p className="text-xs text-muted-foreground">
              Code expires in 10 minutes. It can be used once.
            </p>
            {codeError && (
              <p
                aria-live="assertive"
                className="text-xs text-destructive"
                id="verification-code-error"
                role="alert"
              >
                {codeError}
              </p>
            )}
          </div>

          {formError && (
            <p aria-live="assertive" className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          )}

          <Button
            className="w-full"
            disabled={pending || sendPending || codeExhausted || code.length !== 6}
            type="submit"
          >
            {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
            {pending ? "Verifying" : "Verify email"}
          </Button>
        </form>

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <Button
            disabled={cooldown > 0 || sendPending || pending}
            onClick={() => void requestCode(false)}
            type="button"
            variant="outline"
          >
            {sendPending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
            {resendLabel}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {cooldown > 0
              ? `You can request another code in ${cooldown} seconds.`
              : "You can request a fresh code now."}
          </p>
        </div>

        {showDevelopmentNotice && (
          <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            Development: emails aren&apos;t sent. Find the 6-digit code in the
            terminal running `wrangler dev`.
          </p>
        )}

        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-border pt-4 text-xs">
          <form action="/api/auth/logout" method="post">
            <button
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              type="submit"
            >
              Log out
            </button>
          </form>
          <form action="/api/auth/logout" method="post">
            <button
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              type="submit"
            >
              Use a different account
            </button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
