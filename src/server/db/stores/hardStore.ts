/**
 * Every query on the tables of the hard mode.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { db } from "../connection.js";
import { hardPuzzleStats, hardSolutions, hardStreakDays, users } from "../schema.js";
import { isolatedTransaction } from "../transaction.js";
import { spendHintOn } from "./spend.js";
import type { HintSpendResult } from "./spend.js";
import type { CompletionResult, HallOfFameCounts } from "./types.js";
import { HARD_MAX_HINTS } from "../../../common/hintTokens.js";
import { isStreakDay } from "../../../common/progress/hard.js";
import type { HardPuzzle } from "../../../common/puzzle.js";
import type { Piece } from "../../../common/types.js";

const forPuzzle = (userId: string, { month, day, weekday }: HardPuzzle) => and(
    eq(hardPuzzleStats.userId, userId),
    eq(hardPuzzleStats.month, month),
    eq(hardPuzzleStats.day, day),
    eq(hardPuzzleStats.weekday, weekday)
);

const solutionOf = ({ month, day, weekday }: HardPuzzle) => and(
    eq(hardSolutions.month, month),
    eq(hardSolutions.day, day),
    eq(hardSolutions.weekday, weekday)
);

/** Record hint #hintNumber for a puzzle and spend a token when it costs one. */
export const spendHint = async (userId: string, puzzle: HardPuzzle, hintNumber: number): Promise<HintSpendResult> =>
    spendHintOn(userId, hintNumber, HARD_MAX_HINTS, {
        read: async (tx) => {
            const [row] = await tx.select({ firstCompletedAt: hardPuzzleStats.firstCompletedAt, hintsUsed: hardPuzzleStats.hintsUsed })
                .from(hardPuzzleStats)
                .where(forPuzzle(userId, puzzle));
            return row;
        },
        write: async (tx, hintsUsed) => {
            const { month, day, weekday } = puzzle;
            await tx.insert(hardPuzzleStats)
                .values({ userId, month, day, weekday, hintsUsed })
                .onConflictDoUpdate({
                    target: [hardPuzzleStats.userId, hardPuzzleStats.month, hardPuzzleStats.day, hardPuzzleStats.weekday],
                    set: { hintsUsed }
                });
        }
    });

export const getHintsUsed = async (userId: string, puzzle: HardPuzzle): Promise<number> => {
    const rows = await db.select({ hintsUsed: hardPuzzleStats.hintsUsed })
        .from(hardPuzzleStats)
        .where(forPuzzle(userId, puzzle))
        .limit(1);
    return rows[0]?.hintsUsed ?? 0;
};

/** Record the first started time. A later start of the same puzzle changes nothing. */
export const recordStart = async (userId: string, { month, day, weekday }: HardPuzzle): Promise<void> => {
    await db.insert(hardPuzzleStats)
        .values({ userId, month, day, weekday, firstStartedAt: new Date() })
        .onConflictDoNothing();
};

/**
 * Record a solved puzzle, and the streak day when the player solved it on the day it names.
 * Without `solvedOn` the puzzle still counts, and no streak day is added.
 * One transaction: a retry of a half-saved solve cannot lose the streak day.
 * A replay adds a streak day but no completion, so `tokenGranted` stays false.
 */
export const recordCompletion = async (userId: string, puzzle: HardPuzzle, solvedOn?: string): Promise<CompletionResult> =>
    isolatedTransaction(async (tx) => {
        const { month, day, weekday } = puzzle;
        const recorded = await tx.insert(hardPuzzleStats)
            .values({ userId, month, day, weekday, firstStartedAt: new Date(), firstCompletedAt: new Date() })
            .onConflictDoUpdate({
                target: [hardPuzzleStats.userId, hardPuzzleStats.month, hardPuzzleStats.day, hardPuzzleStats.weekday],
                set: { firstCompletedAt: new Date() },
                where: isNull(hardPuzzleStats.firstCompletedAt)
            })
            .returning({ userId: hardPuzzleStats.userId });

        let streakDayAdded = false;
        if (solvedOn !== undefined && isStreakDay(puzzle, solvedOn)) {
            const added = await tx.insert(hardStreakDays)
                .values({ userId, solvedOn })
                .onConflictDoNothing()
                .returning({ userId: hardStreakDays.userId });
            streakDayAdded = added.length > 0;
        }

        return { tokenGranted: recorded.length > 0, streakDayAdded };
    });

/** Every puzzle the user has a row for, solved or not. */
export const getUserPuzzles = async (userId: string) =>
    db.select({
        month: hardPuzzleStats.month,
        day: hardPuzzleStats.day,
        weekday: hardPuzzleStats.weekday,
        firstCompletedAt: hardPuzzleStats.firstCompletedAt
    })
        .from(hardPuzzleStats)
        .where(eq(hardPuzzleStats.userId, userId));

/** The real days (YYYY-MM-DD) on which the user solved that day's puzzle, oldest first. */
export const getStreakDays = async (userId: string): Promise<string[]> => {
    const rows = await db.select({ solvedOn: hardStreakDays.solvedOn })
        .from(hardStreakDays)
        .where(eq(hardStreakDays.userId, userId));
    return rows.map(row => row.solvedOn).sort();
};

/** Played and solved counts of every user, for the Hall of Fame. */
export const getHallOfFameCounts = async (): Promise<HallOfFameCounts[]> =>
    db.select({
        userId: users.id,
        daysPlayed: sql<number>`count(${hardPuzzleStats.userId})`.mapWith(Number),
        daysSolved: sql<number>`count(${hardPuzzleStats.firstCompletedAt})`.mapWith(Number),
        daysPlayedWithHint: sql<number>`count(CASE WHEN ${hardPuzzleStats.hintsUsed} > 0 THEN 1 END)`.mapWith(Number),
        daysSolvedWithHint: sql<number>`count(CASE WHEN ${hardPuzzleStats.hintsUsed} > 0 AND ${hardPuzzleStats.firstCompletedAt} IS NOT NULL THEN 1 END)`.mapWith(Number)
    })
        .from(users)
        .leftJoin(hardPuzzleStats, eq(users.id, hardPuzzleStats.userId))
        .groupBy(users.id)
        .orderBy(users.id);

export const getSolution = async (puzzle: HardPuzzle, log: FastifyBaseLogger): Promise<Piece[] | null> => {
    const result = await db.select().from(hardSolutions).where(solutionOf(puzzle));
    const pieces = result[0]?.pieces ?? null;
    log.info({ puzzle, cacheHit: !!pieces }, `[HardStore] Cache ${pieces ? "HIT" : "MISS"}`);
    return pieces;
};

export const saveSolution = async (puzzle: HardPuzzle, pieces: Piece[], log: FastifyBaseLogger): Promise<void> => {
    const { month, day, weekday } = puzzle;
    await db.insert(hardSolutions).values({ month, day, weekday, pieces }).onConflictDoNothing();
    log.info({ puzzle }, "[HardStore] Cached solution");
};
