import type { Mode } from "../../../common/modes/types.js";
import type { HardPuzzle, Puzzle } from "../../../common/puzzle.js";
import { puzzleKey } from "../../../common/puzzle.js";
import * as hardStore from "./hardStore.js";
import * as normalStore from "./normalStore.js";
import type { ModeStore } from "./types.js";

const hard = (puzzle: Puzzle): HardPuzzle => {
    if (puzzle.mode !== "hard") {
        throw new Error(`The hard store cannot read a ${puzzle.mode} puzzle`);
    }
    return puzzle;
};

const NORMAL_STORE: ModeStore = {
    spendHint: (userId, { month, day }, hintNumber) => normalStore.spendHint(userId, month, day, hintNumber),
    getHintsUsed: (userId, { month, day }) => normalStore.getHintsUsed(userId, month, day),
    recordStart: (userId, puzzle) => normalStore.recordStart(userId, puzzle),
    recordCompletion: async (userId, puzzle) => ({ tokenGranted: await normalStore.recordCompletion(userId, puzzle) }),
    getHallOfFameCounts: () => normalStore.getHallOfFameCounts(),
    getSolution: (puzzle, log) => normalStore.getSolution(puzzleKey(puzzle), log),
    saveSolution: (puzzle, pieces, log) => normalStore.saveSolution(puzzleKey(puzzle), pieces, log)
};

const HARD_STORE: ModeStore = {
    spendHint: (userId, puzzle, hintNumber) => hardStore.spendHint(userId, hard(puzzle), hintNumber),
    getHintsUsed: (userId, puzzle) => hardStore.getHintsUsed(userId, hard(puzzle)),
    recordStart: (userId, puzzle) => hardStore.recordStart(userId, hard(puzzle)),
    recordCompletion: (userId, puzzle, solvedOn) => hardStore.recordCompletion(userId, hard(puzzle), solvedOn),
    getHallOfFameCounts: () => hardStore.getHallOfFameCounts(),
    getSolution: (puzzle, log) => hardStore.getSolution(hard(puzzle), log),
    saveSolution: (puzzle, pieces, log) => hardStore.saveSolution(hard(puzzle), pieces, log)
};

/** The store of each mode. */
export const STORES: Readonly<Record<Mode, ModeStore>> = { normal: NORMAL_STORE, hard: HARD_STORE };
