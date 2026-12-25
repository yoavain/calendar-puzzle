import { eq } from "drizzle-orm";
import type { db } from "./connection.js";
import { easyPuzzleStats, hardPuzzleStats, userPuzzleStats } from "./schema.js";
import { computeTokenBalance } from "../../common/hintTokens.js";

/**
 * The hint token balance of a user. All modes share one balance, so it comes from the stats of every mode.
 * A transaction that spends a token passes itself, after it locks the user row.
 */
export const readTokenBalance = async (executor: Pick<typeof db, "select">, userId: string): Promise<number> => {
    // One after the other: a transaction has one connection
    const normal = await executor.select({ firstCompletedAt: userPuzzleStats.firstCompletedAt, hintsUsed: userPuzzleStats.hintsUsed })
        .from(userPuzzleStats)
        .where(eq(userPuzzleStats.userId, userId));
    const hard = await executor.select({ firstCompletedAt: hardPuzzleStats.firstCompletedAt, hintsUsed: hardPuzzleStats.hintsUsed })
        .from(hardPuzzleStats)
        .where(eq(hardPuzzleStats.userId, userId));
    const easy = await executor.select({ firstCompletedAt: easyPuzzleStats.firstCompletedAt, hintsUsed: easyPuzzleStats.hintsUsed })
        .from(easyPuzzleStats)
        .where(eq(easyPuzzleStats.userId, userId));

    return computeTokenBalance([...normal, ...hard, ...easy].map(row => ({ completed: row.firstCompletedAt !== null, hintsUsed: row.hintsUsed })));
};
