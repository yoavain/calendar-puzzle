import { DAYS_IN_MONTH } from "../../src/common/consts";
import { difficultyOf, difficultyRanges } from "../../src/common/difficulty/index";
import { EASY_SOLUTION_COUNTS, HARD_SOLUTION_COUNTS, NORMAL_SOLUTION_COUNTS } from "../../src/common/difficulty/solutionCounts";
import { MODES } from "../../src/common/modes/index";
import type { NormalPuzzle, Puzzle } from "../../src/common/puzzle";

const EASY_PUZZLES: Puzzle[] = Array.from({ length: 31 }, (_, index): Puzzle => ({ mode: "easy", day: index + 1 }));

const NORMAL_PUZZLES: NormalPuzzle[] = DAYS_IN_MONTH.flatMap((days, month) =>
    Array.from({ length: days }, (_, index): NormalPuzzle => ({ mode: "normal", month, day: index + 1 })));

const HARD_PUZZLES: Puzzle[] = NORMAL_PUZZLES.flatMap(({ month, day }) =>
    Array.from({ length: 7 }, (_, weekday): Puzzle => ({ mode: "hard", month, day, weekday })));

/** How many puzzles have level 5, 4, 3, 2 and 1. */
const spread = (puzzles: Puzzle[]): number[] =>
    [5, 4, 3, 2, 1].map(level => puzzles.filter(puzzle => difficultyOf(puzzle) === level).length);

describe("solution counts", () => {
    it("has a solvable count for every puzzle", () => {
        expect(EASY_SOLUTION_COUNTS).toHaveLength(MODES.easy.totalPuzzles);
        expect(NORMAL_SOLUTION_COUNTS).toHaveLength(MODES.normal.totalPuzzles);
        expect(HARD_SOLUTION_COUNTS).toHaveLength(MODES.hard.totalPuzzles);
        expect(Math.min(...EASY_SOLUTION_COUNTS, ...NORMAL_SOLUTION_COUNTS, ...HARD_SOLUTION_COUNTS)).toBeGreaterThan(0);
    });
});

describe("difficultyOf", () => {
    it("spreads the puzzles of each mode over the levels as planned", () => {
        expect(spread(EASY_PUZZLES)).toEqual([2, 5, 9, 8, 7]);
        expect(spread(NORMAL_PUZZLES)).toEqual([12, 57, 117, 108, 72]);
        expect(spread(HARD_PUZZLES)).toEqual([122, 355, 790, 780, 515]);
    });

    // The counts come from an independent count of finished boards
    it.each<[string, Puzzle, number]>([
        ["Easy day 22 (13)", { mode: "easy", day: 22 }, 5],
        ["Easy day 9 (157)", { mode: "easy", day: 9 }, 1],
        ["Oct 6 (7 solutions)", { mode: "normal", month: 9, day: 6 }, 5],
        ["Dec 2 (32)", { mode: "normal", month: 11, day: 2 }, 4],
        ["Dec 3 (67)", { mode: "normal", month: 11, day: 3 }, 2],
        ["Dec 23 (115)", { mode: "normal", month: 11, day: 23 }, 1],
        ["Mon Apr 6 (97)", { mode: "hard", month: 3, day: 6, weekday: 1 }, 5],
        ["Sat Dec 5 (407)", { mode: "hard", month: 11, day: 5, weekday: 6 }, 5],
        ["Tue Jun 7 (10,374)", { mode: "hard", month: 5, day: 7, weekday: 2 }, 1]
    ])("gives %s its level", (_, puzzle, level) => {
        expect(difficultyOf(puzzle)).toBe(level);
    });
});

describe("difficultyRanges", () => {
    it("lists the levels from the highest, with no gap between them", () => {
        expect(difficultyRanges("normal")).toEqual([
            { level: 5, from: null, to: 19 },
            { level: 4, from: 20, to: 34 },
            { level: 3, from: 35, to: 59 },
            { level: 2, from: 60, to: 89 },
            { level: 1, from: 90, to: null }
        ]);
    });
});
