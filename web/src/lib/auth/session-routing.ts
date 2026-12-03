export type SessionState = "logged-out" | "unverified" | "verified";

function isProtectedPath(pathname: string) {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/incidents" ||
    pathname.startsWith("/incidents/")
  );
}

function isAuthPath(pathname: string) {
  return pathname === "/login" || pathname === "/signup";
}

function containsControlCharacters(value: string) {
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

export function safeInternalPath(value: string | null | undefined) {
  if (typeof value !== "string") return null;
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    containsControlCharacters(value)
  ) {
    return null;
  }

  try {
    const target = new URL(value, "https://uptime-monitor.invalid");
    if (target.origin !== "https://uptime-monitor.invalid") return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

function withNext(path: string, next: string | null) {
  const safeNext = safeInternalPath(next);
  return safeNext
    ? `${path}?next=${encodeURIComponent(safeNext)}`
    : path;
}

function currentPath(pathname: string, searchParams: URLSearchParams) {
  const query = searchParams.toString();
  return `${pathname}${query ? `?${query}` : ""}`;
}

export function resolveSessionRedirect(
  pathname: string,
  searchParams: URLSearchParams,
  state: SessionState,
): string | null {
  const next = safeInternalPath(searchParams.get("next"));

  if (state === "logged-out") {
    if (isProtectedPath(pathname)) {
      return withNext("/login", currentPath(pathname, searchParams));
    }
    if (pathname === "/verify-email") return "/login";
    return null;
  }

  if (state === "unverified") {
    if (isProtectedPath(pathname)) {
      return withNext("/verify-email", currentPath(pathname, searchParams));
    }
    if (isAuthPath(pathname)) return withNext("/verify-email", next);
    return null;
  }

  if (isAuthPath(pathname) || pathname === "/verify-email") {
    return next ?? "/dashboard";
  }

  return null;
}

export function maskEmailAddress(email: string) {
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}
