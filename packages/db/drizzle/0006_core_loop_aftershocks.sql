CREATE TABLE IF NOT EXISTS "aftershock_completions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aftershock_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text DEFAULT 'honour' NOT NULL,
	"trust_weight" double precision DEFAULT 0.5 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "aftershock_completions" ADD CONSTRAINT "aftershock_completions_aftershock_id_aftershocks_id_fk" FOREIGN KEY ("aftershock_id") REFERENCES "public"."aftershocks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "aftershock_completions" ADD CONSTRAINT "aftershock_completions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "aftershock_completions_user_uidx" ON "aftershock_completions" USING btree ("aftershock_id","user_id");
