ALTER TABLE "real_world_targets" ADD COLUMN IF NOT EXISTS "public_url" text;--> statement-breakpoint
ALTER TABLE "real_world_targets" ADD COLUMN IF NOT EXISTS "kind" text DEFAULT 'celeb' NOT NULL;--> statement-breakpoint
ALTER TABLE "real_world_targets" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "real_world_targets" ADD COLUMN IF NOT EXISTS "counter_target_id" uuid;--> statement-breakpoint
ALTER TABLE "real_world_targets" ADD COLUMN IF NOT EXISTS "delta_target" integer DEFAULT 10000 NOT NULL;--> statement-breakpoint
ALTER TABLE "real_world_nominations" ADD COLUMN IF NOT EXISTS "target_id" uuid;--> statement-breakpoint
ALTER TABLE "real_world_nominations" ADD COLUMN IF NOT EXISTS "orb_spent" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "real_world_nominations" ADD CONSTRAINT "real_world_nominations_target_id_real_world_targets_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."real_world_targets"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "round_id" uuid;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "counter_target_id" uuid;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "task_id" uuid;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "trend_tier" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "winner_team" text;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "d_score" double precision;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "baseline_count" integer;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "result_count_60" integer;--> statement-breakpoint
ALTER TABLE "raid_rounds" ADD COLUMN IF NOT EXISTS "result_count_120" integer;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "raid_rounds" ADD CONSTRAINT "raid_rounds_counter_target_id_real_world_targets_id_fk" FOREIGN KEY ("counter_target_id") REFERENCES "public"."real_world_targets"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "follower_snapshots" ADD COLUMN IF NOT EXISTS "raid_round_id" uuid;--> statement-breakpoint
ALTER TABLE "follower_snapshots" ADD COLUMN IF NOT EXISTS "phase" text DEFAULT 'baseline' NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "follower_snapshots" ADD CONSTRAINT "follower_snapshots_raid_round_id_raid_rounds_id_fk" FOREIGN KEY ("raid_round_id") REFERENCES "public"."raid_rounds"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
