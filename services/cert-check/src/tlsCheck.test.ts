import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertResolvesToPublicIp,
  checkRequestSchema,
  HostNotAllowedError,
  isPrivateIpAddress,
  isValidHostInput,
  normalizeHost,
} from "./validate.ts";

describe("normalizeHost", () => {
  it("lowercases and removes a single trailing dot", () => {
    assert.equal(normalizeHost("Example.COM."), "example.com");
    assert.equal(normalizeHost("2606:4700::1111"), "2606:4700::1111");
  });
});

describe("isValidHostInput", () => {
  it("accepts bare hostnames and IP literals", () => {
    for (const host of [
      "example.com",
      "sub.example.com.",
      "example.co.uk",
      "8.8.8.8",
      "2606:4700:4700::1111",
      "::ffff:8.8.8.8",
    ]) {
      assert.equal(isValidHostInput(host), true, host);
    }
  });

  it("rejects URLs, userinfo, whitespace and embedded ports", () => {
    for (const host of [
      "https://example.com",
      "example.com/check",
      "user@example.com",
      "example.com:443",
      " example.com",
      "example.com ",
      "exa mple.com",
      "[::1]",
      "",
      "a".repeat(254),
    ]) {
      assert.equal(isValidHostInput(host), false, host);
    }
  });

  it("rejects malformed and local-only hostnames", () => {
    for (const host of [
      "localhost",
      "api.localhost",
      "printer.local",
      "box.internal",
      "-bad.example.com",
      "bad_.example.com",
      `${"a".repeat(64)}.com`,
      "2130706433",
    ]) {
      assert.equal(isValidHostInput(host), false, host);
    }
  });
});

describe("isPrivateIpAddress", () => {
  it("rejects private, loopback, link-local and unspecified IPv4", () => {
    for (const ip of [
      "127.0.0.1",
      "10.0.0.1",
      "172.16.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "0.0.0.0",
      "100.64.0.1",
    ]) {
      assert.equal(isPrivateIpAddress(ip), true, ip);
    }
  });

  it("rejects private IPv6 and IPv4-mapped private addresses", () => {
    for (const ip of [
      "::1",
      "::",
      "0:0:0:0:0:0:0:1",
      "fc00::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "::ffff:192.168.1.1",
      "::127.0.0.1",
    ]) {
      assert.equal(isPrivateIpAddress(ip), true, ip);
    }
  });

  it("allows public addresses", () => {
    for (const ip of [
      "8.8.8.8",
      "1.1.1.1",
      "93.184.216.34",
      "2606:4700:4700::1111",
      "2001:4860:4860::8888",
      "::ffff:8.8.8.8",
    ]) {
      assert.equal(isPrivateIpAddress(ip), false, ip);
    }
  });

  it("blocks literal private IPs without touching DNS", async () => {
    await assert.rejects(
      () => assertResolvesToPublicIp("127.0.0.1"),
      HostNotAllowedError,
    );
    await assert.rejects(
      () => assertResolvesToPublicIp("::1"),
      HostNotAllowedError,
    );
    await assertResolvesToPublicIp("8.8.8.8");
  });
});

describe("checkRequestSchema", () => {
  it("defaults the port to 443 and normalizes the host", () => {
    const result = checkRequestSchema.parse({ host: "Example.COM." });
    assert.deepEqual(result, { host: "example.com", port: 443 });
  });

  it("rejects non-443 ports, string ports and unknown keys", () => {
    for (const value of [
      { host: "example.com", port: 8443 },
      { host: "example.com", port: "443" },
      { host: "example.com", extra: true },
    ]) {
      assert.equal(checkRequestSchema.safeParse(value).success, false);
    }
  });

  it("rejects invalid and private hosts", () => {
    for (const host of [
      "https://example.com",
      "example.com:443",
      "localhost",
      "127.0.0.1",
      "10.0.0.1",
      "::1",
    ]) {
      assert.equal(checkRequestSchema.safeParse({ host }).success, false, host);
    }
  });
});
