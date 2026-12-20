CREATE TABLE "hard_puzzle_stats" (
	"user_id" varchar NOT NULL,
	"month" integer NOT NULL,
	"day" integer NOT NULL,
	"weekday" integer NOT NULL,
	"first_started_at" timestamp DEFAULT now() NOT NULL,
	"first_completed_at" timestamp,
	"hints_used" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "hard_puzzle_stats_user_id_month_day_weekday_pk" PRIMARY KEY("user_id","month","day","weekday"),
	CONSTRAINT "hard_hints_used_range" CHECK ("hard_puzzle_stats"."hints_used" BETWEEN 0 AND 9)
);
--> statement-breakpoint
CREATE TABLE "hard_solutions" (
	"month" integer NOT NULL,
	"day" integer NOT NULL,
	"weekday" integer NOT NULL,
	"pieces" jsonb NOT NULL,
	CONSTRAINT "hard_solutions_month_day_weekday_pk" PRIMARY KEY("month","day","weekday")
);
--> statement-breakpoint
CREATE TABLE "hard_streak_days" (
	"user_id" varchar NOT NULL,
	"solved_on" date NOT NULL,
	CONSTRAINT "hard_streak_days_user_id_solved_on_pk" PRIMARY KEY("user_id","solved_on")
);
--> statement-breakpoint
ALTER TABLE "hard_puzzle_stats" ADD CONSTRAINT "hard_puzzle_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hard_streak_days" ADD CONSTRAINT "hard_streak_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;