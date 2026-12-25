import { sql } from "drizzle-orm";
import { boolean, check, date, integer, jsonb, pgTable, primaryKey, timestamp, varchar } from "drizzle-orm/pg-core";
import type { Piece } from "../../common/types.js";
import type { UserSettings } from "../../common/restTypes.js";
import { EASY_MAX_HINTS, HARD_MAX_HINTS, MAX_HINTS } from "../../common/hintTokens.js";

export const solutions = pgTable("solutions", {
    dateKey: varchar("date_key", { length: 5 }).primaryKey(), // '01-01' to '12-31'
    pieces: jsonb("pieces").$type<Piece[]>().notNull()
});

export const users = pgTable("users", {
    id: varchar("id").primaryKey(), // Google ID string
    isAdmin: boolean("is_admin").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    settings: jsonb("settings").$type<UserSettings>().default({}).notNull()
});

export const userPuzzleStats = pgTable("user_puzzle_stats", {
    userId: varchar("user_id").notNull().references(() => users.id),
    month: integer("month").notNull(), // 0-11
    day: integer("day").notNull(), // 1-31
    firstStartedAt: timestamp("first_started_at").defaultNow().notNull(),
    firstCompletedAt: timestamp("first_completed_at"),
    hintsUsed: integer("hints_used").default(0).notNull() // 0..MAX_HINTS
}, (table) => {
    return {
        pk: primaryKey({ columns: [table.userId, table.month, table.day] }),
        // Built from MAX_HINTS: changing it makes `npm run db:generate` emit the new constraint
        hintsUsedRange: check("hints_used_range", sql`${table.hintsUsed} BETWEEN 0 AND ${sql.raw(String(MAX_HINTS))}`)
    };
});

// Hard mode has its own tables. A puzzle there is a month, a day and a weekday.
export const hardSolutions = pgTable("hard_solutions", {
    month: integer("month").notNull(), // 0-11
    day: integer("day").notNull(), // 1-31
    weekday: integer("weekday").notNull(), // 0-6, Sunday is 0, as Date.getDay()
    pieces: jsonb("pieces").$type<Piece[]>().notNull()
}, (table) => {
    return {
        pk: primaryKey({ columns: [table.month, table.day, table.weekday] })
    };
});

export const hardPuzzleStats = pgTable("hard_puzzle_stats", {
    userId: varchar("user_id").notNull().references(() => users.id),
    month: integer("month").notNull(), // 0-11
    day: integer("day").notNull(), // 1-31
    weekday: integer("weekday").notNull(), // 0-6, Sunday is 0
    firstStartedAt: timestamp("first_started_at").defaultNow().notNull(),
    firstCompletedAt: timestamp("first_completed_at"),
    hintsUsed: integer("hints_used").default(0).notNull() // 0..HARD_MAX_HINTS
}, (table) => {
    return {
        pk: primaryKey({ columns: [table.userId, table.month, table.day, table.weekday] }),
        hintsUsedRange: check("hard_hints_used_range", sql`${table.hintsUsed} BETWEEN 0 AND ${sql.raw(String(HARD_MAX_HINTS))}`)
    };
});

// The real dates on which a user solved that day's hard puzzle. A replay adds a day here but no completion.
export const hardStreakDays = pgTable("hard_streak_days", {
    userId: varchar("user_id").notNull().references(() => users.id),
    solvedOn: date("solved_on").notNull()
}, (table) => {
    return {
        pk: primaryKey({ columns: [table.userId, table.solvedOn] })
    };
});

// Easy mode has its own table. A puzzle there is a day of the month. It has no month and no streak.
export const easyPuzzleStats = pgTable("easy_puzzle_stats", {
    userId: varchar("user_id").notNull().references(() => users.id),
    day: integer("day").notNull(), // 1-31
    firstStartedAt: timestamp("first_started_at").defaultNow().notNull(),
    firstCompletedAt: timestamp("first_completed_at"),
    hintsUsed: integer("hints_used").default(0).notNull() // 0..EASY_MAX_HINTS
}, (table) => {
    return {
        pk: primaryKey({ columns: [table.userId, table.day] }),
        hintsUsedRange: check("easy_hints_used_range", sql`${table.hintsUsed} BETWEEN 0 AND ${sql.raw(String(EASY_MAX_HINTS))}`)
    };
});

// Inferred types - automatically stay in sync with schema
export type Solution = typeof solutions.$inferSelect;
export type NewSolution = typeof solutions.$inferInsert;

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type UserPuzzleStats = typeof userPuzzleStats.$inferSelect;
export type NewUserPuzzleStats = typeof userPuzzleStats.$inferInsert;
