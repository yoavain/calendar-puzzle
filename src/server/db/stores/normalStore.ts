/**
 * Every query on the tables of the normal mode.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { db } from "../connection.js";
import { solutions, userPuzzleStats, users } from "../schema.js";
import { spendHintOn } from "./spend.js";
import type { HintSpendResult } from "./spend.js";
import { MAX_HINTS } from "../../../common/hintTokens.js";
import type { Piece, PuzzleDate } from "../../../common/types.js";

export type { HintSpendResult };

const userDate = (userId: string, month: number, day: number) => and(
    eq(userPuzzleStats.userId, userId),
    eq(userPuzzleStats.month, month),
    eq(userPuzzleStats.day, day)
);

/**
 * Record hint #hintNumber for a date and spend a token when it costs one.
 * The user row lock and the balance are in `spendHintOn`.
 */
export const spendHint = async (userId: string, month: number, day: number, hintNumber: number): Promise<HintSpendResult> =>
    spendHintOn(userId, hintNumber, MAX_HINTS, {
        read: async (tx) => {
            const [row] = await tx.select({ firstCompletedAt: userPuzzleStats.firstCompletedAt, hintsUsed: userPuzzleStats.hintsUsed })
                .from(userPuzzleStats)
                .where(userDate(userId, month, day));
            return row;
        },
        write: async (tx, hintsUsed) => {
            await tx.insert(userPuzzleStats)
                .values({ userId, month, day, hintsUsed })
                .onConflictDoUpdate({
                    target: [userPuzzleStats.userId, userPuzzleStats.month, userPuzzleStats.day],
                    set: { hintsUsed }
                });
        }
    });

export const getHintsUsed = async (userId: string, month: number, day: number): Promise<number> => {
    const rows = await db.select({ hintsUsed: userPuzzleStats.hintsUsed })
        .from(userPuzzleStats)
        .where(userDate(userId, month, day))
        .limit(1);
    return rows[0]?.hintsUsed ?? 0;
};

/** Record the first started time. A later start of the same date changes nothing. */
export const recordStart = async (userId: string, { month, day }: PuzzleDate): Promise<void> => {
    await db.insert(userPuzzleStats)
        .values({
            userId,
            month,
            day,
            firstStartedAt: new Date()
        })
        .onConflictDoNothing();
};

/**
 * Record a solved date. True only when this call set first_completed_at,
 * which is exactly when a token is earned.
 */
export const recordCompletion = async (userId: string, { month, day }: PuzzleDate): Promise<boolean> => {
    const recorded = await db.insert(userPuzzleStats)
        .values({
            userId,
            month,
            day,
            firstStartedAt: new Date(), // Fallback if /start wasn't called
            firstCompletedAt: new Date()
        })
        .onConflictDoUpdate({
            target: [userPuzzleStats.userId, userPuzzleStats.month, userPuzzleStats.day],
            set: {
                firstCompletedAt: new Date()
            },
            where: isNull(userPuzzleStats.firstCompletedAt)
        })
        .returning({ userId: userPuzzleStats.userId });
    return recorded.length > 0;
};

/** Every date the user has a row for, solved or not. */
export const getUserDates = async (userId: string) =>
    db.select({
        month: userPuzzleStats.month,
        day: userPuzzleStats.day,
        firstCompletedAt: userPuzzleStats.firstCompletedAt
    })
        .from(userPuzzleStats)
        .where(eq(userPuzzleStats.userId, userId));

/** Played and solved counts of every user, for the Hall of Fame. */
export const getHallOfFameCounts = async () =>
    db.select({
        userId: users.id,
        daysPlayed: sql<number>`count(${userPuzzleStats.userId})`.mapWith(Number),
        daysSolved: sql<number>`count(${userPuzzleStats.firstCompletedAt})`.mapWith(Number),
        daysPlayedWithHint: sql<number>`count(CASE WHEN ${userPuzzleStats.hintsUsed} > 0 THEN 1 END)`.mapWith(Number),
        daysSolvedWithHint: sql<number>`count(CASE WHEN ${userPuzzleStats.hintsUsed} > 0 AND ${userPuzzleStats.firstCompletedAt} IS NOT NULL THEN 1 END)`.mapWith(Number)
    })
        .from(users)
        .leftJoin(userPuzzleStats, eq(users.id, userPuzzleStats.userId))
        .groupBy(users.id)
        .orderBy(users.id);

export const getSolution = async (dateKey: string, log: FastifyBaseLogger): Promise<Piece[] | null> => {
    const result = await db.select().from(solutions).where(eq(solutions.dateKey, dateKey));
    const pieces = result[0]?.pieces ?? null;
    log.info({ dateKey, cacheHit: !!pieces }, `[NormalStore] Cache ${pieces ? "HIT" : "MISS"}`);
    return pieces;
};

export const saveSolution = async (dateKey: string, pieces: Piece[], log: FastifyBaseLogger): Promise<void> => {
    await db.insert(solutions).values({ dateKey, pieces }).onConflictDoNothing();
    log.info({ dateKey }, "[NormalStore] Cached solution");
};
