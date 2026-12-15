ALTER TABLE "heists" ADD COLUMN "challenger_user_id" text;--> statement-breakpoint
ALTER TABLE "heists" ADD COLUMN "seed" text;--> statement-breakpoint
ALTER TABLE "heists" ADD COLUMN "score" integer;--> statement-breakpoint
ALTER TABLE "heists" ADD CONSTRAINT "heists_challenger_user_id_user_id_fk" FOREIGN KEY ("challenger_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
