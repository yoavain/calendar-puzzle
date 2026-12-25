import type { Mode } from "../../../common/modes/types.js";
import type { EasyPuzzle, HardPuzzle, Puzzle } from "../../../common/puzzle.js";
import { puzzleKey } from "../../../common/puzzle.js";
import * as easyStore from "./easyStore.js";
import * as hardStore from "./hardStore.js";
import * as normalStore from "./normalStore.js";
import type { ModeStore } from "./types.js";

/** The puzzle, when it is one of the mode. A store never reads a puzzle of another mode. */
const only = <M extends Mode>(mode: M, puzzle: Puzzle): Extract<Puzzle, { mode: M }> => {
    if (puzzle.mode !== mode) {
        throw new Error(`The ${mode} store cannot read a ${puzzle.mode} puzzle`);
    }
    return puzzle as Extract<Puzzle, { mode: M }>;
};
const easy = (puzzle: Puzzle): EasyPuzzle => only("easy", puzzle);
const normal = (puzzle: Puzzle) => only("normal", puzzle);
const hard = (puzzle: Puzzle): HardPuzzle => only("hard", puzzle);

const EASY_STORE: ModeStore = {
    spendHint: (userId, puzzle, hintNumber) => easyStore.spendHint(userId, easy(puzzle), hintNumber),
    getHintsUsed: (userId, puzzle) => easyStore.getHintsUsed(userId, easy(puzzle)),
    recordStart: (userId, puzzle) => easyStore.recordStart(userId, easy(puzzle)),
    recordCompletion: (userId, puzzle) => easyStore.recordCompletion(userId, easy(puzzle)),
    getHallOfFameCounts: () => easyStore.getHallOfFameCounts(),
    getSolution: async puzzle => easyStore.getSolution(easy(puzzle)),
    saveSolution: async (puzzle, pieces) => easyStore.saveSolution(easy(puzzle), pieces)
};

const NORMAL_STORE: ModeStore = {
    spendHint: (userId, puzzle, hintNumber) => {
        const { month, day } = normal(puzzle);
        return normalStore.spendHint(userId, month, day, hintNumber);
    },
    getHintsUsed: (userId, puzzle) => {
        const { month, day } = normal(puzzle);
        return normalStore.getHintsUsed(userId, month, day);
    },
    recordStart: (userId, puzzle) => normalStore.recordStart(userId, normal(puzzle)),
    recordCompletion: async (userId, puzzle) => ({ tokenGranted: await normalStore.recordCompletion(userId, normal(puzzle)) }),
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
export const STORES: Readonly<Record<Mode, ModeStore>> = { easy: EASY_STORE, normal: NORMAL_STORE, hard: HARD_STORE };
