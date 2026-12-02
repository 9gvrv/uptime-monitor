import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { z } from "zod";

export const MAX_HOST_LENGTH = 253;

const HOSTNAME_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4_SUFFIX = /(\d{1,3}(?:\.\d{1,3}){3})$/;

/** Raised when a host is syntactically fine but points at a non-public address. */
export class HostNotAllowedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HostNotAllowedError";
  }
}

/** Canonical form used for DNS lookups, SNI and TLS connection attempts. */
export function normalizeHost(input: string): string {
  const host = input.trim().toLowerCase();
  return host.endsWith(".") ? host.slice(0, -1) : host;
}

// Covers loopback, private, link-local, unspecified and CGNAT ranges.
function isPrivateIpv4(octets: number[]): boolean {
  if (octets.length !== 4) return false;
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/** Expand a validated IPv6 literal into 16 bytes (used only for range checks). */
function parseIpv6(host: string): number[] | null {
  let normalized = host;
  const suffix = normalized.match(IPV4_SUFFIX);
  if (suffix) {
    // e.g. ::ffff:127.0.0.1 -> ::ffff:7f00:1
    const octets = suffix[1].split(".").map(Number);
    if (
      octets.length !== 4 ||
      octets.some(
        (octet) => !Number.isInteger(octet) || octet < 0 || octet > 255,
      )
    )
      return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${normalized.slice(0, suffix.index)}${high}:${low}`;
  }

  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const groups = (part: string): number[] =>
    part === ""
      ? []
      : part.split(":").map((group) => Number.parseInt(group, 16));

  const head = groups(halves[0] ?? "");
  const tail = halves.length === 2 ? groups(halves[1] ?? "") : [];
  if (
    [...head, ...tail].some(
      (group) => !Number.isInteger(group) || group < 0 || group > 0xffff,
    )
  )
    return null;

  const missing = 8 - head.length - tail.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
  const words = [...head, ...Array.from({ length: missing }, () => 0), ...tail];
  return words.flatMap((word) => [(word >> 8) & 0xff, word & 0xff]);
}

/** Pure range check for literal IPv4/IPv6 addresses. */
export function isPrivateIpAddress(host: string): boolean {
  const value = host.toLowerCase();
  const family = isIP(value);
  if (family === 4) return isPrivateIpv4(value.split(".").map(Number));
  if (family !== 6) return false;

  const bytes = parseIpv6(value);
  if (!bytes) return false;

  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d) forms.
  if (
    bytes.slice(0, 10).every((byte) => byte === 0) &&
    bytes[10] === 0xff &&
    bytes[11] === 0xff
  )
    return isPrivateIpv4(bytes.slice(12));
  // Also covers :: (0.0.0.0) and ::1 (127.0.0.1).
  if (bytes.slice(0, 12).every((byte) => byte === 0))
    return isPrivateIpv4(bytes.slice(12));

  if ((bytes[0] & 0xfe) === 0xfc) return true; // fc00::/7 unique local
  if (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80) return true; // fe80::/10
  return false;
}

/**
 * Syntax-only check: a bare DNS name or IP literal, never a URL, userinfo or
 * host:port pair. Private ranges are rejected separately by the schema and by
 * `assertResolvesToPublicIp`.
 */
export function isValidHostInput(input: string): boolean {
  if (
    typeof input !== "string" ||
    input.length === 0 ||
    input.length > MAX_HOST_LENGTH
  )
    return false;
  if (/\s/.test(input)) return false;
  if (["/", "\\", "@", "%"].some((char) => input.includes(char))) return false;

  const host = normalizeHost(input);
  if (host.length === 0 || host.length > MAX_HOST_LENGTH) return false;
  if (isIP(host) !== 0) return true; // bare IPv4/IPv6 literal (no brackets)

  const labels = host.split(".");
  if (labels.length < 2) return false; // no single-label / localhost-style names
  if (labels.every((label) => /^\d+$/.test(label))) return false; // decimal IP tricks
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  )
    return false;
  return labels.every((label) => HOSTNAME_LABEL.test(label));
}

/**
 * DNS pre-check before opening the TLS socket. Any private resolved address
 * blocks the request. NOTE: this is best-effort -- `tls.connect` resolves the
 * name again, so a hostile resolver could still rebind to a private address
 * between the two lookups (TOCTOU). Keep the service on a public network with
 * no route to internal services as the real defence in depth.
 */
export async function assertResolvesToPublicIp(host: string): Promise<void> {
  if (isIP(host) !== 0) {
    if (isPrivateIpAddress(host))
      throw new HostNotAllowedError("Host is a private or reserved IP address");
    return;
  }

  try {
    const addresses = await lookup(host, { all: true });
    if (addresses.some(({ address }) => isPrivateIpAddress(address)))
      throw new HostNotAllowedError(
        "Host resolves to a private or reserved IP address",
      );
  } catch (error) {
    if (error instanceof HostNotAllowedError) throw error;
    // Let tls.connect report DNS failures with the documented ENOTFOUND shape.
  }
}

export const checkRequestSchema = z
  .object({
    host: z
      .string()
      .max(MAX_HOST_LENGTH, "host must be at most 253 characters")
      .refine(
        isValidHostInput,
        "host must be a bare hostname or IP address (no URL, userinfo or port)",
      )
      .refine(
        (host) => !isPrivateIpAddress(normalizeHost(host)),
        "host must be a public hostname or IP address",
      )
      .transform(normalizeHost),
    port: z.literal(443).default(443),
  })
  .strict();

export type CheckRequest = z.infer<typeof checkRequestSchema>;
