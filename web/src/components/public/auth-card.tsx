"use client";

import { useRef, useState, type FormEvent, type Ref } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/request";
import { loginSchema, signupSchema } from "@/lib/auth/validation";
import { safeInternalPath } from "@/lib/auth/session-routing";

type AuthMode = "login" | "signup";
type AuthField = "email" | "password" | "confirmPassword";
type FieldErrors = Partial<Record<AuthField, string>>;

const routeSuccessSchema = z.object({
  success: z.literal(true),
  data: z.object({
    email: z.email(),
    emailVerified: z.boolean(),
  }),
});

const routeFailureSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  errors: z.array(z.unknown()).default([]),
});

const fieldErrorSchema = z.array(
  z.object({ field: z.string(), message: z.string() }),
);

async function submitCredentials(
  mode: AuthMode,
  values: { email: string; password: string; confirmPassword?: string },
) {
  const response = await fetch(`/api/auth/${mode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const payload: unknown = await response.json().catch(() => null);
  const success = routeSuccessSchema.safeParse(payload);

  if (response.ok && success.success) return success.data.data;

  const failure = routeFailureSchema.safeParse(payload);
  if (failure.success) {
    throw new ApiError(failure.data.message, failure.data.errors, response.status);
  }
  throw new ApiError("The request could not be completed.", [], response.status);
}

function fieldErrorsFromApi(errors: unknown[]): FieldErrors {
  const parsed = fieldErrorSchema.safeParse(errors);
  if (!parsed.success) return {};

  const fieldErrors: FieldErrors = {};
  for (const issue of parsed.data) {
    const field = issue.field.split(".")[0] as AuthField;
    if (
      (field === "email" ||
        field === "password" ||
        field === "confirmPassword") &&
      !fieldErrors[field]
    ) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

function PasswordInput({
  id,
  label,
  value,
  error,
  autoComplete,
  inputRef,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  autoComplete: "current-password" | "new-password";
  inputRef: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          aria-describedby={error ? errorId : undefined}
          aria-invalid={Boolean(error)}
          autoComplete={autoComplete}
          className="pr-10"
          id={id}
          onChange={(event) => onChange(event.target.value)}
          ref={inputRef}
          type={visible ? "text" : "password"}
          value={value}
        />
        <Button
          aria-controls={id}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          className="absolute right-1 top-1/2 -translate-y-1/2"
          onClick={() => setVisible((current) => !current)}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          {visible ? (
            <EyeOff aria-hidden="true" />
          ) : (
            <Eye aria-hidden="true" />
          )}
        </Button>
      </div>
      {error && (
        <p className="text-xs text-destructive" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function AuthCard({
  mode,
  nextPath,
}: {
  mode: AuthMode;
  nextPath: string | null;
}) {
  const router = useRouter();
  const inputRefs = useRef<Partial<Record<AuthField, HTMLInputElement | null>>>({});
  const [values, setValues] = useState({
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  function updateField(field: AuthField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
  }

  function focusFirstError(errors: FieldErrors) {
    const firstField = (Object.keys(errors) as AuthField[])[0];
    if (firstField) inputRefs.current[firstField]?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setFieldErrors({});

    const parsed =
      mode === "signup"
        ? signupSchema.safeParse(values)
        : loginSchema.safeParse({
            email: values.email,
            password: values.password,
          });

    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "") as AuthField;
        if (
          (field === "email" ||
            field === "password" ||
            field === "confirmPassword") &&
          !errors[field]
        ) {
          errors[field] = issue.message;
        }
      }
      setFieldErrors(errors);
      focusFirstError(errors);
      return;
    }

    setPending(true);
    try {
      const account = await submitCredentials(
        mode,
        mode === "signup"
          ? parsed.data
          : { email: parsed.data.email, password: parsed.data.password },
      );

      const safeNext = safeInternalPath(nextPath);
      const destination = account.emailVerified
        ? safeNext ?? "/dashboard"
        : safeNext
          ? `/verify-email?next=${encodeURIComponent(safeNext)}`
          : "/verify-email";
      router.replace(destination);
      router.refresh();
    } catch (error) {
      if (mode === "login") {
        // A 401 is the only response that means the credentials are wrong.
        // Surface other failures (missing API URL, upstream 5xx, network)
        // instead of telling the user their password is bad.
        setFormError(
          error instanceof ApiError && error.statusCode === 401
            ? "We couldn't log you in with those details. Check your email and password and try again."
            : error instanceof ApiError
              ? error.message
              : "We couldn't log you in right now. Please try again.",
        );
        inputRefs.current.email?.focus();
      } else if (error instanceof ApiError) {
        const errors = fieldErrorsFromApi(error.errors);
        setFieldErrors(errors);
        setFormError(
          Object.keys(errors).length > 0
            ? "Review the highlighted fields."
            : error.message,
        );
        focusFirstError(errors);
        if (Object.keys(errors).length === 0) inputRefs.current.email?.focus();
      } else {
        setFormError("We couldn't create your account right now. Try again.");
        inputRefs.current.email?.focus();
      }
    } finally {
      setPending(false);
    }
  }

  const isSignup = mode === "signup";

  return (
    <Card className="w-full">
      <CardHeader>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignup ? "Sign up" : "Log in"}
          <span className="text-primary">.</span>
        </h1>
        <CardDescription>
          {isSignup
            ? "Create an account to keep an eye on your websites."
            : "Sign in to return to your monitors."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${mode}-email`}>Email</Label>
            <Input
              aria-describedby={fieldErrors.email ? `${mode}-email-error` : undefined}
              aria-invalid={Boolean(fieldErrors.email)}
              autoComplete="email"
              id={`${mode}-email`}
              onChange={(event) => updateField("email", event.target.value)}
              ref={(element) => {
                inputRefs.current.email = element;
              }}
              type="email"
              value={values.email}
            />
            {fieldErrors.email && (
              <p
                className="text-xs text-destructive"
                id={`${mode}-email-error`}
                role="alert"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <PasswordInput
            autoComplete={isSignup ? "new-password" : "current-password"}
            error={fieldErrors.password}
            id={`${mode}-password`}
            inputRef={(element) => {
              inputRefs.current.password = element;
            }}
            label="Password"
            onChange={(value) => updateField("password", value)}
            value={values.password}
          />

          {isSignup && (
            <PasswordInput
              autoComplete="new-password"
              error={fieldErrors.confirmPassword}
              id="signup-confirm-password"
              inputRef={(element) => {
                inputRefs.current.confirmPassword = element;
              }}
              label="Confirm password"
              onChange={(value) => updateField("confirmPassword", value)}
              value={values.confirmPassword}
            />
          )}

          {formError && (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          )}

          <Button className="w-full" disabled={pending} type="submit">
            {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
            {pending
              ? isSignup
                ? "Creating account"
                : "Logging in"
              : isSignup
                ? "Create account"
                : "Log in"}
          </Button>
        </form>

        <p className="text-sm text-muted-foreground">
          {isSignup ? "Already have an account?" : "New to Uptime Monitor?"}{" "}
          <Link
            className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            href={
              nextPath
                ? `${isSignup ? "/login" : "/signup"}?next=${encodeURIComponent(nextPath)}`
                : isSignup
                  ? "/login"
                  : "/signup"
            }
          >
            {isSignup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
