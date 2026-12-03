"use client";

import { useEffect, useState, type FormEvent } from "react";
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
import { ApiError } from "@/lib/api/request";
import { verifyCodeSchema } from "@/lib/auth/validation";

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
  const payload: unknown = await response.json().catch(() => null);
  const success = routeSuccessSchema.safeParse(payload);

  if (response.ok && success.success) {
    const data = dataSchema.safeParse(success.data.data);
    if (data.success) return data.data;
    throw new ApiError("The server returned unexpected data.", [], response.status);
  }

  const failure = routeFailureSchema.safeParse(payload);
  if (failure.success) {
    throw new ApiError(failure.data.message, failure.data.errors, response.status);
  }
  throw new ApiError("The request could not be completed.", [], response.status);
}

export function VerifyEmailForm({
  codeRequestFailed,
}: {
  codeRequestFailed: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [formError, setFormError] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    codeRequestFailed
      ? "We couldn't request a code automatically. Use Resend to try again."
      : "A six-digit code was requested if your account is eligible.",
  );
  const [cooldown, setCooldown] = useState(codeRequestFailed ? 0 : 60);
  const [pending, setPending] = useState(false);
  const [resendPending, setResendPending] = useState(false);

  useEffect(() => {
    if (cooldown === 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function onCodeChange(value: string) {
    setCode(value);
    setCodeError("");
    setFormError("");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeError("");
    setFormError("");

    const parsed = verifyCodeSchema.safeParse({ code });
    if (!parsed.success) {
      setCodeError(parsed.error.issues[0]?.message ?? "Enter all six digits.");
      return;
    }

    setPending(true);
    try {
      await postAuthAction(
        "/api/auth/verify",
        z.object({ emailVerified: z.literal(true) }),
        parsed.data,
      );
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 400) {
        setCodeError(
          "That code couldn't be accepted. It may be incorrect, expired, already used, or past its five-attempt limit. Request a new code when the cooldown ends.",
        );
      } else if (error instanceof ApiError && error.statusCode === 429) {
        setFormError("Too many requests. Wait a little before trying again.");
      } else {
        setFormError("We couldn't verify your email right now. Try again.");
      }
    } finally {
      setPending(false);
    }
  }

  async function onResend() {
    setFormError("");
    setResendPending(true);
    try {
      await postAuthAction(
        "/api/auth/request-code",
        z.object({ requested: z.boolean() }),
      );
      setCode("");
      setCodeError("");
      setCooldown(60);
      setStatusMessage(
        "If your account is eligible, a fresh code has been requested. It expires in 10 minutes.",
      );
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 429) {
        setFormError("Too many requests. Wait a little before trying again.");
      } else {
        setFormError("We couldn't request a new code right now. Try again later.");
      }
    } finally {
      setResendPending(false);
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <h1 className="text-2xl font-semibold tracking-tight">
          Verify your email
          <span className="text-primary">.</span>
        </h1>
        <CardDescription>
          Enter the six-digit code sent to your email address.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {statusMessage}
        </p>

        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <div className="flex flex-col gap-3">
            <Label htmlFor="verification-code">Verification code</Label>
            <InputOTP
              aria-describedby={codeError ? "verification-code-error" : undefined}
              aria-invalid={Boolean(codeError)}
              autoComplete="one-time-code"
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
              Codes expire after 10 minutes, work once, and allow up to five
              attempts.
            </p>
            {codeError && (
              <p
                className="text-xs text-destructive"
                id="verification-code-error"
                role="alert"
              >
                {codeError}
              </p>
            )}
          </div>

          {formError && (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          )}

          <Button className="w-full" disabled={pending} type="submit">
            {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
            {pending ? "Verifying" : "Verify email"}
          </Button>
        </form>

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <Button
            disabled={cooldown > 0 || resendPending}
            onClick={onResend}
            type="button"
            variant="outline"
          >
            {resendPending && (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            )}
            {resendPending
              ? "Requesting code"
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : "Resend code"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {cooldown > 0
              ? `You can request another code in ${cooldown} seconds.`
              : "You can request a fresh code now."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
