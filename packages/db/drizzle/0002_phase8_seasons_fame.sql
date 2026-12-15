CREATE UNIQUE INDEX IF NOT EXISTS "season_memberships_season_user_uidx" ON "season_memberships" USING btree ("season_id","user_id");--> statement-breakpoint
ALTER TABLE "raids" ADD COLUMN IF NOT EXISTS "winner_team" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "raid_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"raid_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"team" text NOT NULL,
	"kind" text NOT NULL,
	"power" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "raid_actions" ADD CONSTRAINT "raid_actions_raid_id_raids_id_fk" FOREIGN KEY ("raid_id") REFERENCES "public"."raids"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "raid_actions" ADD CONSTRAINT "raid_actions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
