import type { Mode } from "./modes/types";
import { DAYS_IN_MONTH } from "./consts";

/** One puzzle of one mode. Months count from 0, weekdays from 0 for Sunday. */
export type Puzzle =
    | { mode: "normal"; month: number; day: number }
    | { mode: "hard"; month: number; day: number; weekday: number };

export type HardPuzzle = Extract<Puzzle, { mode: "hard" }>;

const two = (value: number): string => String(value).padStart(2, "0");

/**
 * The text that names a puzzle: MM-DD in the normal mode, MM-DD-W in the hard mode (W is the weekday, 0-6).
 * It is the solution cache key, the path segment and the seed of the hint order. Do not change the format.
 */
export const puzzleKey = (puzzle: Puzzle): string => {
    const date = `${two(puzzle.month + 1)}-${two(puzzle.day)}`;
    return puzzle.mode === "hard" ? `${date}-${puzzle.weekday}` : date;
};

/** The pattern of a puzzle key, for path parameters. */
export const PUZZLE_KEY_PATTERNS: Readonly<Record<Mode, string>> = {
    normal: "^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$",
    hard: "^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])-[0-6]$"
};

/** False for a day that its month does not have, such as February 31. February 29 is a date. */
const isCalendarDate = ({ month, day }: { month: number; day: number }): boolean =>
    day >= 1 && day <= (DAYS_IN_MONTH[month] ?? 0);

/** The fields that can name a puzzle. Each mode reads its own. */
export interface PuzzleFields {
    month?: number;
    day?: number;
    weekday?: number;
}

/** The puzzle of a mode that the fields name. Null when a field is missing or the date does not exist. */
export const puzzleFrom = (mode: Mode, { month, day, weekday }: PuzzleFields): Puzzle | null => {
    if (month === undefined || day === undefined || !isCalendarDate({ month, day })) {
        return null;
    }
    if (mode === "normal") {
        return { mode, month, day };
    }
    return weekday === undefined ? null : { mode, month, day, weekday };
};

/** Read a puzzle key back. Returns null for text that is not a puzzle of the mode. */
export const parsePuzzleKey = (mode: Mode, key: string): Puzzle | null => {
    const match = new RegExp(PUZZLE_KEY_PATTERNS[mode]).test(key) ? key.split("-").map(Number) : null;
    if (!match) {
        return null;
    }
    const [monthNumber, day, weekday] = match;
    return puzzleFrom(mode, { month: monthNumber - 1, day, weekday });
};

/** The puzzle of a mode on a calendar day, by the local date of the device. */
export const puzzleOfDate = (mode: Mode, date: Date): Puzzle => {
    const day = { month: date.getMonth(), day: date.getDate() };
    return mode === "hard" ? { mode, ...day, weekday: date.getDay() } : { mode, ...day };
};

/** The fields that name a puzzle in a request: month and day, and the weekday of a hard puzzle. */
export const puzzleFields = (puzzle: Puzzle): { month: number; day: number; weekday?: number } =>
    puzzle.mode === "hard" ? { month: puzzle.month, day: puzzle.day, weekday: puzzle.weekday } : { month: puzzle.month, day: puzzle.day };

/** True when both name the same puzzle of the same mode. */
export const isSamePuzzle = (a: Puzzle, b: Puzzle): boolean => puzzleKey(a) === puzzleKey(b) && a.mode === b.mode;
