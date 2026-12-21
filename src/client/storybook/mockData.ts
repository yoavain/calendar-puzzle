import { initializeBoard, initializePieces } from "../../common/initialize";
import type { PuzzleDate } from "../../common/types";
import type { Puzzle } from "../../common/puzzle";
import type { HardPuzzleDate } from "../../common/restTypes";

export const JAN_1: PuzzleDate = { month: 0, day: 1 };
export const STORY_DATE: PuzzleDate = { month: 1, day: 20 }; // Feb 20
export const STORY_PUZZLE: Puzzle = { mode: "normal", ...STORY_DATE };
/** Sat, Dec 5 */
export const STORY_HARD_PUZZLE: Puzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };

/** Some hard puzzles solved: two weekdays of Dec 5 and one of Dec 6 */
export const MOCK_HARD_COMPLETED: HardPuzzleDate[] = [
    { month: 11, day: 5, weekday: 6 },
    { month: 11, day: 5, weekday: 2 },
    { month: 11, day: 6, weekday: 0 }
];
export const MOCK_HARD_PLAYED: HardPuzzleDate[] = [...MOCK_HARD_COMPLETED, { month: 11, day: 5, weekday: 1 }];
export const MOCK_STREAK_DAYS: string[] = ["2026-12-19", "2026-12-20", "2026-12-21"];

export const makeMockBoard = (date: PuzzleDate = JAN_1) => initializeBoard(date);
export const makeMockPieces = () => initializePieces();

export const MOCK_COMPLETED_DATES: PuzzleDate[] = [
    { month: 0, day: 1 },
    { month: 0, day: 2 },
    { month: 1, day: 15 },
    { month: 1, day: 16 },
    { month: 1, day: 17 },
    { month: 1, day: 18 }
];

export const MOCK_PLAYED_DATES: PuzzleDate[] = [...MOCK_COMPLETED_DATES, { month: 1, day: 20 }];
