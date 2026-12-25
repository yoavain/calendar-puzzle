CREATE TABLE "easy_puzzle_stats" (
	"user_id" varchar NOT NULL,
	"day" integer NOT NULL,
	"first_started_at" timestamp DEFAULT now() NOT NULL,
	"first_completed_at" timestamp,
	"hints_used" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "easy_puzzle_stats_user_id_day_pk" PRIMARY KEY("user_id","day"),
	CONSTRAINT "easy_hints_used_range" CHECK ("easy_puzzle_stats"."hints_used" BETWEEN 0 AND 5)
);
--> statement-breakpoint
ALTER TABLE "easy_puzzle_stats" ADD CONSTRAINT "easy_puzzle_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;