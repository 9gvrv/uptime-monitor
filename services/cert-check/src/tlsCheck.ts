import { isIP } from "node:net";
import { connect, type PeerCertificate, type TLSSocket } from "node:tls";
import { assertResolvesToPublicIp, type CheckRequest } from "./validate.ts";

export const TLS_TIMEOUT_MS = 10_000;

export type CertCheckStatus = "valid" | "invalid" | "error";

export interface CertCheckResult {
  status: CertCheckStatus;
  subject: string | null;
  issuer: string | null;
  serialNumber: string | null;
  fingerprintSha256: string | null;
  validFrom: string | null;
  validTo: string | null;
  protocol: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

interface CertificateDetails {
  subject: string | null;
  issuer: string | null;
  serialNumber: string | null;
  fingerprintSha256: string | null;
  validFrom: string | null;
  validTo: string | null;
}

const EMPTY_DETAILS: CertificateDetails = {
  subject: null,
  issuer: null,
  serialNumber: null,
  fingerprintSha256: null,
  validFrom: null,
  validTo: null,
};

function nonEmpty(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function toIso(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const date = new Date(value); // Node emits "Dec  2 13:00:00 2026 GMT"
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// OpenSSL-ish readable form: /C=US/O=Example/CN=example.com
function formatDistinguishedName(
  name: Record<string, string | string[] | undefined> | undefined,
): string | null {
  if (!name) return null;
  const parts = Object.entries(name).flatMap(([key, value]) => {
    const values = Array.isArray(value) ? value : [value];
    return values
      .filter(
        (entry): entry is string =>
          typeof entry === "string" && entry.length > 0,
      )
      .map((entry) => `${key}=${entry}`);
  });
  return parts.length > 0 ? `/${parts.join("/")}` : null;
}

function readCertificateDetails(socket: TLSSocket): CertificateDetails | null {
  let cert: PeerCertificate;
  try {
    cert = socket.getPeerCertificate();
  } catch {
    return null;
  }
  if (!cert || Object.keys(cert).length === 0) return null; // no peer certificate
  return {
    subject: formatDistinguishedName(cert.subject),
    issuer: formatDistinguishedName(cert.issuer),
    serialNumber: nonEmpty(cert.serialNumber),
    fingerprintSha256: nonEmpty(cert.fingerprint256 ?? cert.fingerprint),
    validFrom: toIso(cert.valid_from),
    validTo: toIso(cert.valid_to),
  };
}

function readProtocol(socket: TLSSocket): string | null {
  try {
    return socket.getProtocol();
  } catch {
    return null;
  }
}

function describeError(error: unknown): { code: string; message: string } {
  const err = error as { code?: unknown; message?: unknown } | null | undefined;
  const code =
    typeof err?.code === "string" && err.code.length > 0
      ? err.code
      : "TLS_ERROR";
  let message = "TLS check failed";
  if (error instanceof Error && error.message) message = error.message;
  else if (typeof err?.message === "string" && err.message)
    message = err.message;
  return { code, message };
}

const AUTHORIZATION_ERROR_MESSAGES: Record<string, string> = {
  CERT_HAS_EXPIRED: "Certificate has expired",
  CERT_OUT_OF_DATE: "Certificate is not yet valid",
  CERT_REVOKED: "Certificate has been revoked",
  DEPTH_ZERO_SELF_SIGNED_CERT: "Self-signed certificate",
  SELF_SIGNED_CERT_IN_CHAIN: "Self-signed certificate in chain",
  ERR_TLS_CERT_ALTNAME_INVALID: "Hostname does not match the certificate",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "Unable to verify the first certificate",
  INVALID_CHAIN: "Invalid certificate chain",
};

/**
 * Node 24 exposes `socket.authorizationError` as a bare code string; older
 * versions expose an Error whose `code` holds the same value. Handle both.
 */
function authorizationErrorInfo(error: unknown): {
  code: string | null;
  message: string | null;
} {
  if (typeof error === "string") {
    const code = nonEmpty(error);
    return {
      code,
      message: code
        ? (AUTHORIZATION_ERROR_MESSAGES[code] ??
          `Peer certificate is not trusted (${code})`)
        : null,
    };
  }
  const err = error as (Error & { code?: string }) | null | undefined;
  const code = nonEmpty(err?.code);
  const message = nonEmpty(err?.message);
  return {
    code,
    message:
      message ??
      (code
        ? (AUTHORIZATION_ERROR_MESSAGES[code] ??
          `Peer certificate is not trusted (${code})`)
        : "Peer certificate is not trusted"),
  };
}

function failureResult(
  error: { code: string; message: string },
  details: CertificateDetails | null = null,
  protocol: string | null = null,
): CertCheckResult {
  return {
    status: "error",
    ...(details ?? EMPTY_DETAILS),
    protocol,
    errorCode: error.code,
    errorMessage: error.message,
  };
}

/**
 * Connect with verification disabled so expired/self-signed certificates still
 * complete the handshake. Trust is then decided by `socket.authorized`, NOT by
 * the fact that the handshake succeeded. The socket is always destroyed before
 * the promise settles.
 */
export async function checkCertificate({
  host,
  port,
}: CheckRequest): Promise<CertCheckResult> {
  await assertResolvesToPublicIp(host);

  return new Promise<CertCheckResult>((resolve) => {
    let socket: TLSSocket;
    try {
      socket = connect({
        host,
        port,
        servername: isIP(host) === 0 ? host : undefined, // no SNI for IP literals
        rejectUnauthorized: false,
        timeout: TLS_TIMEOUT_MS,
        minVersion: "TLSv1.2",
      });
    } catch (error) {
      const failure = describeError(error);
      resolve({
        status: "error",
        ...EMPTY_DETAILS,
        protocol: null,
        errorCode: failure.code,
        errorMessage: failure.message,
      });
      return;
    }

    let settled = false;
    const finish = (result: CertCheckResult): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.on("secureConnect", () => {
      const details = readCertificateDetails(socket);
      const protocol = readProtocol(socket);
      if (!details) {
        finish(
          failureResult(
            {
              code: "NO_PEER_CERTIFICATE",
              message: "TLS handshake completed without a peer certificate",
            },
            null,
            protocol,
          ),
        );
        return;
      }

      if (!socket.authorized) {
        const { code, message } = authorizationErrorInfo(
          socket.authorizationError,
        );
        finish({
          status: "invalid",
          ...details,
          protocol,
          errorCode: code ?? "CERT_NOT_TRUSTED",
          errorMessage: message,
        });
        return;
      }

      finish({
        status: "valid",
        ...details,
        protocol,
        errorCode: null,
        errorMessage: null,
      });
    });

    // Keep an error listener attached for the socket's whole lifetime so a
    // late error after settle can never crash the process.
    socket.on("error", (error) => {
      finish(
        failureResult(
          describeError(error),
          readCertificateDetails(socket),
          readProtocol(socket),
        ),
      );
    });

    socket.on("timeout", () => {
      finish(
        failureResult(
          {
            code: "ETIMEDOUT",
            message: `TLS handshake did not complete within ${TLS_TIMEOUT_MS}ms`,
          },
          readCertificateDetails(socket),
          readProtocol(socket),
        ),
      );
    });

    socket.on("close", () => {
      finish(
        failureResult(
          {
            code: "ECONNRESET",
            message: "TLS connection closed before the handshake completed",
          },
          readCertificateDetails(socket),
          readProtocol(socket),
        ),
      );
    });
  });
}
