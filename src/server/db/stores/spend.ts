import { eq } from "drizzle-orm";
import { users } from "../schema.js";
import { isolatedTransaction } from "../transaction.js";
import type { Transaction } from "../transaction.js";
import { readTokenBalance } from "../tokenBalance.js";
import { evaluateHintRequest } from "../../../common/hintTokens.js";
import type { HintErrorCode } from "../../../common/hintTokens.js";

export type HintSpendResult =
    | { ok: true; hintsUsed: number; tokenBalance: number }
    | { ok: false; code: HintErrorCode; tokenBalance: number };

/** How a mode reads and writes the stats row of one puzzle. */
export interface PuzzleRow {
    read: (tx: Transaction) => Promise<{ firstCompletedAt: Date | null; hintsUsed: number } | undefined>;
    write: (tx: Transaction, hintsUsed: number) => Promise<void>;
}

/**
 * Record hint #hintNumber for a puzzle and spend a token when it costs one.
 *
 * The transaction starts by locking the user row, so two concurrent requests
 * of the same user (two tabs, a double click, two modes) run one after the other and
 * cannot spend the same token.
 */
export const spendHintOn = async (userId: string, hintNumber: number, maxHints: number, row: PuzzleRow): Promise<HintSpendResult> =>
    isolatedTransaction<HintSpendResult>(async (tx) => {
        await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");

        const balance = await readTokenBalance(tx, userId);
        const current = await row.read(tx);
        const hintsUsed = current?.hintsUsed ?? 0;

        const decision = evaluateHintRequest({
            hintNumber,
            hintsUsed,
            isSolved: current?.firstCompletedAt != null,
            balance,
            maxHints
        });

        if (decision.kind === "reject") {
            return { ok: false, code: decision.code, tokenBalance: balance };
        }
        if (decision.kind === "replay") {
            return { ok: true, hintsUsed, tokenBalance: balance };
        }

        await row.write(tx, hintNumber);

        return { ok: true, hintsUsed: hintNumber, tokenBalance: balance - decision.cost };
    });
