import { DAYS_IN_MONTH, WEEKDAYS } from "../consts";
import type { Mode } from "../modes/types";
import type { Puzzle } from "../puzzle";
import type { PuzzleDate } from "../types";
import { EASY_SOLUTION_COUNTS, HARD_SOLUTION_COUNTS, NORMAL_SOLUTION_COUNTS } from "./solutionCounts";

/** 5 is the level with the fewest solutions. A level compares a puzzle with the other puzzles of its mode only. */
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export const MAX_DIFFICULTY: Difficulty = 5;

/** From the highest level to the lowest, as the legend shows them. */
const LEVELS: readonly Difficulty[] = [5, 4, 3, 2, 1];

/**
 * The first solution count of levels 4, 3, 2 and 1. Level 5 is everything below the first number.
 * The cuts give about 5, 15, 30, 30 and 20 percent of the puzzles to levels 5 to 1, rounded to readable numbers.
 */
const CUT_OFFS: Readonly<Record<Mode, readonly number[]>> = {
    easy: [20, 38, 45, 75],
    normal: [20, 35, 60, 90],
    hard: [500, 900, 1600, 2700]
};

/** The place of a date in a list of all 366 dates. */
const dateIndexOf = ({ month, day }: PuzzleDate): number =>
    DAYS_IN_MONTH.slice(0, month).reduce((sum, days) => sum + days, 0) + day - 1;

const solutionCountOf = (puzzle: Puzzle): number => {
    switch (puzzle.mode) {
        case "easy":
            return EASY_SOLUTION_COUNTS[puzzle.day - 1];
        case "normal":
            return NORMAL_SOLUTION_COUNTS[dateIndexOf(puzzle)];
        case "hard":
            return HARD_SOLUTION_COUNTS[dateIndexOf(puzzle) * WEEKDAYS.length + puzzle.weekday];
    }
};

/** The difficulty level of a puzzle. Fewer solutions give a higher level. */
export const difficultyOf = (puzzle: Puzzle): Difficulty => {
    const count = solutionCountOf(puzzle);
    return LEVELS[CUT_OFFS[puzzle.mode].filter(cutOff => count >= cutOff).length];
};

export interface DifficultyRange {
    level: Difficulty;
    /** The fewest solutions of the level. Null for the highest level, which has no lower end. */
    from: number | null;
    /** The most solutions of the level. Null for the lowest level, which has no upper end. */
    to: number | null;
}

/** The solution counts of each level of a mode, from the highest level to the lowest. */
export const difficultyRanges = (mode: Mode): DifficultyRange[] => {
    const cutOffs = CUT_OFFS[mode];
    return LEVELS.map((level, index) => ({
        level,
        from: index === 0 ? null : cutOffs[index - 1],
        to: index === cutOffs.length ? null : cutOffs[index] - 1
    }));
};
