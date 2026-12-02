CREATE TYPE "certificate_status" AS ENUM('valid', 'invalid', 'error');--> statement-breakpoint
CREATE TABLE "certificate_checks" (
	"monitor_id" integer PRIMARY KEY,
	"status" "certificate_status" NOT NULL,
	"subject" text,
	"issuer" text,
	"serial_number" varchar(128),
	"fingerprint_sha256" varchar(128),
	"valid_from" timestamp with time zone,
	"valid_to" timestamp with time zone,
	"protocol" varchar(16),
	"error_code" text,
	"error_message" text,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "monitors" ADD COLUMN "certificate_check_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "monitors" ADD COLUMN "next_certificate_check_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE INDEX "ix_monitors_next_certificate_check_at" ON "monitors" ("next_certificate_check_at");--> statement-breakpoint
ALTER TABLE "certificate_checks" ADD CONSTRAINT "certificate_checks_monitor_id_monitors_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE;