/**
 * Every query on the table of the easy mode.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../connection.js";
import { easyPuzzleStats, users } from "../schema.js";
import { spendHintOn } from "./spend.js";
import type { HintSpendResult } from "./spend.js";
import type { CompletionResult, HallOfFameCounts } from "./types.js";
import { EASY_MAX_HINTS } from "../../../common/hintTokens.js";
import type { EasyPuzzle } from "../../../common/puzzle.js";
import type { Piece } from "../../../common/types.js";

const forPuzzle = (userId: string, { day }: EasyPuzzle) => and(
    eq(easyPuzzleStats.userId, userId),
    eq(easyPuzzleStats.day, day)
);

/** Record hint #hintNumber for a puzzle and spend a token when it costs one. */
export const spendHint = async (userId: string, puzzle: EasyPuzzle, hintNumber: number): Promise<HintSpendResult> =>
    spendHintOn(userId, hintNumber, EASY_MAX_HINTS, {
        read: async (tx) => {
            const [row] = await tx.select({ firstCompletedAt: easyPuzzleStats.firstCompletedAt, hintsUsed: easyPuzzleStats.hintsUsed })
                .from(easyPuzzleStats)
                .where(forPuzzle(userId, puzzle));
            return row;
        },
        write: async (tx, hintsUsed) => {
            await tx.insert(easyPuzzleStats)
                .values({ userId, day: puzzle.day, hintsUsed })
                .onConflictDoUpdate({
                    target: [easyPuzzleStats.userId, easyPuzzleStats.day],
                    set: { hintsUsed }
                });
        }
    });

export const getHintsUsed = async (userId: string, puzzle: EasyPuzzle): Promise<number> => {
    const rows = await db.select({ hintsUsed: easyPuzzleStats.hintsUsed })
        .from(easyPuzzleStats)
        .where(forPuzzle(userId, puzzle))
        .limit(1);
    return rows[0]?.hintsUsed ?? 0;
};

/** Record the first started time. A later start of the same puzzle changes nothing. */
export const recordStart = async (userId: string, { day }: EasyPuzzle): Promise<void> => {
    await db.insert(easyPuzzleStats)
        .values({ userId, day, firstStartedAt: new Date() })
        .onConflictDoNothing();
};

/** Record a solved puzzle. The token is granted by the call that sets first_completed_at, so a replay grants none. */
export const recordCompletion = async (userId: string, { day }: EasyPuzzle): Promise<CompletionResult> => {
    const recorded = await db.insert(easyPuzzleStats)
        .values({ userId, day, firstStartedAt: new Date(), firstCompletedAt: new Date() })
        .onConflictDoUpdate({
            target: [easyPuzzleStats.userId, easyPuzzleStats.day],
            set: { firstCompletedAt: new Date() },
            where: isNull(easyPuzzleStats.firstCompletedAt)
        })
        .returning({ userId: easyPuzzleStats.userId });
    return { tokenGranted: recorded.length > 0 };
};

/** Every puzzle the user has a row for, solved or not. */
export const getUserPuzzles = async (userId: string) =>
    db.select({ day: easyPuzzleStats.day, firstCompletedAt: easyPuzzleStats.firstCompletedAt })
        .from(easyPuzzleStats)
        .where(eq(easyPuzzleStats.userId, userId));

/** Played and solved counts of every user, for the Hall of Fame. */
export const getHallOfFameCounts = async (): Promise<HallOfFameCounts[]> =>
    db.select({
        userId: users.id,
        daysPlayed: sql<number>`count(${easyPuzzleStats.userId})`.mapWith(Number),
        daysSolved: sql<number>`count(${easyPuzzleStats.firstCompletedAt})`.mapWith(Number),
        daysPlayedWithHint: sql<number>`count(CASE WHEN ${easyPuzzleStats.hintsUsed} > 0 THEN 1 END)`.mapWith(Number),
        daysSolvedWithHint: sql<number>`count(CASE WHEN ${easyPuzzleStats.hintsUsed} > 0 AND ${easyPuzzleStats.firstCompletedAt} IS NOT NULL THEN 1 END)`.mapWith(Number)
    })
        .from(users)
        .leftJoin(easyPuzzleStats, eq(users.id, easyPuzzleStats.userId))
        .groupBy(users.id)
        .orderBy(users.id);

// There are only 31 solutions and each takes milliseconds to find, so they stay in memory and need no table.
// The solver always finds the same one, so a restart changes no hint.
const solutions = new Map<number, Piece[]>();

export const getSolution = ({ day }: EasyPuzzle): Piece[] | null => solutions.get(day) ?? null;

export const saveSolution = ({ day }: EasyPuzzle, pieces: Piece[]): void => {
    solutions.set(day, pieces);
};
