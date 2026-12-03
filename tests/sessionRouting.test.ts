import { describe, expect, it } from "vitest";
import {
  maskEmailAddress,
  resolveSessionRedirect,
  safeInternalPath,
} from "../web/src/lib/auth/session-routing.js";

function search(query = "") {
  return new URLSearchParams(query);
}

describe("safeInternalPath", () => {
  it("keeps internal paths and their query strings", () => {
    expect(safeInternalPath("/incidents?status=down")).toBe(
      "/incidents?status=down",
    );
  });

  it.each([
    "https://attacker.example",
    "//attacker.example/path",
    "/\\attacker.example",
    "javascript:alert(1)",
    "/dashboard\nLocation: https://attacker.example",
  ])("rejects unsafe redirect %s", (value) => {
    expect(safeInternalPath(value)).toBeNull();
  });
});

describe("resolveSessionRedirect", () => {
  it("sends logged-out users from protected pages to login", () => {
    expect(
      resolveSessionRedirect("/dashboard", search("tab=checks"), "logged-out"),
    ).toBe("/login?next=%2Fdashboard%3Ftab%3Dchecks");
    expect(resolveSessionRedirect("/verify-email", search(), "logged-out")).toBe(
      "/login",
    );
  });

  it("sends unverified sessions to verification and preserves a protected path", () => {
    expect(
      resolveSessionRedirect("/incidents", search(), "unverified"),
    ).toBe("/verify-email?next=%2Fincidents");
    expect(
      resolveSessionRedirect("/signup", search("next=%2Fincidents"), "unverified"),
    ).toBe("/verify-email?next=%2Fincidents");
  });

  it("sends verified users away from auth pages and verification", () => {
    expect(
      resolveSessionRedirect("/login", search("next=%2Fincidents"), "verified"),
    ).toBe("/incidents");
    expect(
      resolveSessionRedirect("/verify-email", search(), "verified"),
    ).toBe("/dashboard");
  });

  it("does not use an external next destination", () => {
    expect(
      resolveSessionRedirect("/login", search("next=https%3A%2F%2Fevil.example"), "verified"),
    ).toBe("/dashboard");
  });
});

describe("maskEmailAddress", () => {
  it("keeps the first local-part character and domain", () => {
    expect(maskEmailAddress("grace.hopper@gmail.com")).toBe("g***@gmail.com");
  });
});
