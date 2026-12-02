import { z } from "zod";

export const certificateStatusSchema = z.enum(["valid", "invalid", "error"]);

/**
 * Response from the external certificate service. Dates arrive as ISO strings
 * over the wire and are converted to Date objects before being stored.
 */
export const certificateCheckResultSchema = z.object({
  status: certificateStatusSchema,
  subject: z.string().nullable(),
  issuer: z.string().nullable(),
  serialNumber: z.string().nullable(),
  fingerprintSha256: z.string().nullable(),
  validFrom: z.string().datetime().nullable(),
  validTo: z.string().datetime().nullable(),
  protocol: z.string().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
});

export type CertificateCheckResult = z.infer<
  typeof certificateCheckResultSchema
>;

/** Number of days before expiry at which we flag a certificate. */
export const EXPIRY_WARNING_DAYS = 30;

/**
 * API response shape. `daysRemaining` and `expiringSoon` are computed at read
 * time so they never go stale.
 */
export const ReturnCertificateCheck = z.object({
  monitorId: z.number().positive(),
  status: certificateStatusSchema,
  subject: z.string().nullable(),
  issuer: z.string().nullable(),
  serialNumber: z.string().nullable(),
  fingerprintSha256: z.string().nullable(),
  validFrom: z.date().nullable(),
  validTo: z.date().nullable(),
  protocol: z.string().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  checkedAt: z.date(),
  daysRemaining: z.number().int().nullable(),
  expiringSoon: z.boolean(),
});
