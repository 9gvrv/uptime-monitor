CREATE TABLE "monitor_daily_stats" (
	"monitor_id" integer,
	"day" date,
	"total_checks" integer NOT NULL,
	"up_checks" integer NOT NULL,
	"down_checks" integer NOT NULL,
	"degraded_checks" integer NOT NULL,
	"avg_ttfb_ms" double precision,
	"avg_total_ms" double precision,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monitor_daily_stats_pkey" PRIMARY KEY("monitor_id","day")
);
--> statement-breakpoint
CREATE INDEX "ix_health_checks_checked_at" ON "health_checks" ("checked_at");--> statement-breakpoint
ALTER TABLE "monitor_daily_stats" ADD CONSTRAINT "monitor_daily_stats_monitor_id_monitors_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE;