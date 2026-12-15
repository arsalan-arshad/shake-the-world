ALTER TABLE "seasons" ADD COLUMN IF NOT EXISTS "planet_seed" text;--> statement-breakpoint
ALTER TABLE "seasons" ADD COLUMN IF NOT EXISTS "mega_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "seasons" ADD COLUMN IF NOT EXISTS "day_index" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "relics_season_user_uidx" ON "relics" USING btree ("season_id","user_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "season_rollovers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_season_id" uuid NOT NULL,
	"to_season_id" uuid,
	"round_id" uuid,
	"magnitude" double precision NOT NULL,
	"big_bang" boolean DEFAULT false NOT NULL,
	"planet_seed" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "season_rollovers" ADD CONSTRAINT "season_rollovers_from_season_id_seasons_id_fk" FOREIGN KEY ("from_season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "season_rollovers" ADD CONSTRAINT "season_rollovers_to_season_id_seasons_id_fk" FOREIGN KEY ("to_season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "season_rollovers_from_uidx" ON "season_rollovers" USING btree ("from_season_id");
