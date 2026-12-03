"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, logIn, parseFieldErrors, signUp } from "@/lib/api";
import { setToken } from "@/lib/auth";

type Mode = "signup" | "login";
type FieldErrors = Record<string, string>;

interface FieldProps {
  id: string;
  label: string;
  name: string;
  type: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

function Field({
  id,
  label,
  name,
  type,
  autoComplete,
  placeholder,
  value,
  error,
  disabled,
  onChange,
}: FieldProps) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        className="field-input"
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        spellCheck={false}
        value={value}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p className="form-error" id={`${id}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function messageFor(error: ApiError, mode: Mode): string {
  if (error.status === 429) return "Too many attempts. Wait a moment, then try again.";
  if (error.status === 409) return "That email is already registered. Sign in instead.";
  if (error.status === 0) return error.message;
  if (error.status === 401 && mode === "login") {
    return "Email or password is incorrect. Check both and try again.";
  }
  return error.message;
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isSignup = mode === "signup";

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

    const localErrors: FieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      localErrors.email = "Enter an email address with an @ and a domain.";
    }
    if (password.length < 6) {
      localErrors.password = "Use at least 6 characters for your password.";
    }
    if (isSignup && confirmPassword !== password) {
      localErrors.confirmPassword = "The passwords do not match.";
    }

    setFormError(null);
    setFieldErrors(localErrors);
    if (Object.keys(localErrors).length > 0) return;

    setPending(true);
    try {
      const session = isSignup
        ? await signUp({
            email: email.trim(),
            password,
            confirmPassword,
          })
        : await logIn({ email: email.trim(), password });

      setToken(session.token);
      router.push("/me");
    } catch (cause) {
      if (cause instanceof ApiError) {
        const parsed = parseFieldErrors(cause.errors);
        setFieldErrors(parsed.fields);
        setFormError(
          parsed.general.length > 0
            ? parsed.general.join(" ")
            : Object.keys(parsed.fields).length > 0
              ? "Check the highlighted fields and try again."
              : messageFor(cause, mode),
        );
      } else {
        setFormError("Something went wrong. Try again in a moment.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="check-panel" aria-labelledby="auth-form-title">
      <div className="panel-head">
        <h2 className="panel-title" id="auth-form-title">
          {isSignup ? "Account details" : "Your credentials"}
        </h2>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate ref={formRef}>
        <Field
          id="auth-email"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com…"
          value={email}
          error={fieldErrors.email}
          disabled={pending}
          onChange={setEmail}
        />
        <Field
          id="auth-password"
          label="Password"
          name="password"
          type="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          placeholder="At least 6 characters…"
          value={password}
          error={fieldErrors.password}
          disabled={pending}
          onChange={setPassword}
        />
        {isSignup ? (
          <Field
            id="auth-confirm-password"
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat your password…"
            value={confirmPassword}
            error={fieldErrors.confirmPassword}
            disabled={pending}
            onChange={setConfirmPassword}
          />
        ) : null}

        <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" />
              {isSignup ? "Creating account…" : "Signing in…"}
            </>
          ) : isSignup ? (
            "Create account"
          ) : (
            "Sign in"
          )}
        </button>

        {formError ? (
          <p className="form-status" role="alert">
            {formError}
          </p>
        ) : null}
      </form>

      <p className="auth-switch">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link href={isSignup ? "/login" : "/signup"}>
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
