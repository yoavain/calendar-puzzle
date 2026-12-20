import type { FastifyBaseLogger } from "fastify";
import type { Puzzle } from "../../../common/puzzle.js";
import type { Piece } from "../../../common/types.js";
import type { HintSpendResult } from "./spend.js";

export interface CompletionResult {
    /** True only when this call recorded the first solve of the puzzle */
    tokenGranted: boolean;
    /** Hard mode only: true when this call added a streak day */
    streakDayAdded?: boolean;
}

export interface HallOfFameCounts {
    userId: string;
    daysPlayed: number;
    daysSolved: number;
    daysPlayedWithHint: number;
    daysSolvedWithHint: number;
}

/** What the routes need from the tables of one mode. */
export interface ModeStore {
    spendHint: (userId: string, puzzle: Puzzle, hintNumber: number) => Promise<HintSpendResult>;
    getHintsUsed: (userId: string, puzzle: Puzzle) => Promise<number>;
    recordStart: (userId: string, puzzle: Puzzle) => Promise<void>;
    /** `solvedOn` is the checked date on the player's device. Only the hard mode reads it. Without it, no streak day. */
    recordCompletion: (userId: string, puzzle: Puzzle, solvedOn?: string) => Promise<CompletionResult>;
    getHallOfFameCounts: () => Promise<HallOfFameCounts[]>;
    getSolution: (puzzle: Puzzle, log: FastifyBaseLogger) => Promise<Piece[] | null>;
    saveSolution: (puzzle: Puzzle, pieces: Piece[], log: FastifyBaseLogger) => Promise<void>;
}
