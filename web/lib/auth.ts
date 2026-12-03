/**
 * Token storage for the browser. The JWT comes from /auth/signup or /auth/login
 * and is sent as a bearer token by the typed API client.
 */

const TOKEN_KEY = "uptime-monitor.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private browsing or blocked storage: /me will send the user to /login.
  }
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

export function hasToken(): boolean {
  return Boolean(getToken());
}
