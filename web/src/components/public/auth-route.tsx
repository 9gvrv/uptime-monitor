import { redirect } from "next/navigation";
import { AuthCard } from "@/components/public/auth-card";
import { getServerSessionUser } from "@/lib/auth/server-session";
import {
  resolveSessionRedirect,
  safeInternalPath,
} from "@/lib/auth/session-routing";

type AuthRouteProps = {
  mode: "login" | "signup";
  searchParams: Promise<{ next?: string | string[] }>;
};

export async function AuthRoute({ mode, searchParams }: AuthRouteProps) {
  const [{ next }, user] = await Promise.all([
    searchParams,
    getServerSessionUser(),
  ]);
  const nextValue = typeof next === "string" ? next : null;
  const safeNext = safeInternalPath(nextValue);
  const params = new URLSearchParams();
  if (nextValue) params.set("next", nextValue);

  const state = user
    ? user.emailVerified
      ? "verified"
      : "unverified"
    : "logged-out";
  const destination = resolveSessionRedirect(`/${mode}`, params, state);
  if (destination) redirect(destination);

  return <AuthCard mode={mode} nextPath={safeNext} />;
}
