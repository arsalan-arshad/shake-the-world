ALTER TABLE "bosses" ADD COLUMN IF NOT EXISTS "week_index" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "bosses_week_key_uidx" ON "bosses" USING btree ("week_key");--> statement-breakpoint
ALTER TABLE "boss_hits" ADD COLUMN IF NOT EXISTS "shake_id" uuid;--> statement-breakpoint
ALTER TABLE "boss_hits" ADD COLUMN IF NOT EXISTS "round_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "boss_hits" ADD CONSTRAINT "boss_hits_shake_id_shakes_id_fk" FOREIGN KEY ("shake_id") REFERENCES "public"."shakes"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "boss_hits" ADD CONSTRAINT "boss_hits_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "slop_zones" ADD COLUMN IF NOT EXISTS "boss_id" uuid;--> statement-breakpoint
ALTER TABLE "slop_zones" ADD COLUMN IF NOT EXISTS "cleared_at" timestamp with time zone;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "slop_zones" ADD CONSTRAINT "slop_zones_boss_id_bosses_id_fk" FOREIGN KEY ("boss_id") REFERENCES "public"."bosses"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "world_dares" ADD COLUMN IF NOT EXISTS "skin_key" text;--> statement-breakpoint
ALTER TABLE "world_dares" ADD COLUMN IF NOT EXISTS "goal_target" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "world_dares" ADD COLUMN IF NOT EXISTS "reward_item_slug" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "dare_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dare_id" uuid NOT NULL,
	"round_id" uuid,
	"task_id" uuid,
	"status" text DEFAULT 'open' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"skin_ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dare_runs" ADD CONSTRAINT "dare_runs_dare_id_world_dares_id_fk" FOREIGN KEY ("dare_id") REFERENCES "public"."world_dares"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dare_runs" ADD CONSTRAINT "dare_runs_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "dare_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dare_run_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"item_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dare_grants" ADD CONSTRAINT "dare_grants_dare_run_id_dare_runs_id_fk" FOREIGN KEY ("dare_run_id") REFERENCES "public"."dare_runs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dare_grants" ADD CONSTRAINT "dare_grants_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dare_grants" ADD CONSTRAINT "dare_grants_item_id_avatar_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."avatar_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "dare_grants_run_user_uidx" ON "dare_grants" USING btree ("dare_run_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_items_user_item_uidx" ON "user_items" USING btree ("user_id","item_id");
