import type { Mode } from "./modes/types";
import { DAYS_IN_MONTH, MAX_DAYS_IN_MONTH } from "./consts";
import type { PuzzleDate } from "./types";

/** One puzzle of one mode. Months count from 0, weekdays from 0 for Sunday. An easy puzzle has no month. */
export type Puzzle =
    | { mode: "easy"; day: number }
    | { mode: "normal"; month: number; day: number }
    | { mode: "hard"; month: number; day: number; weekday: number };

export type EasyPuzzle = Extract<Puzzle, { mode: "easy" }>;
export type NormalPuzzle = Extract<Puzzle, { mode: "normal" }>;
export type HardPuzzle = Extract<Puzzle, { mode: "hard" }>;

const two = (value: number): string => String(value).padStart(2, "0");

/**
 * The text that names a puzzle: DD in the easy mode, MM-DD in the normal mode, MM-DD-W in the hard mode (W is the weekday, 0-6).
 * It is the solution cache key, the path segment and the seed of the hint order. Do not change the format.
 */
export const puzzleKey = (puzzle: Puzzle): string => {
    if (puzzle.mode === "easy") {
        return two(puzzle.day);
    }
    const date = `${two(puzzle.month + 1)}-${two(puzzle.day)}`;
    return puzzle.mode === "hard" ? `${date}-${puzzle.weekday}` : date;
};

/** The pattern of a puzzle key, for path parameters. */
export const PUZZLE_KEY_PATTERNS: Readonly<Record<Mode, string>> = {
    easy: "^(0[1-9]|[12][0-9]|3[01])$",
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

/** A day that may have a month: every puzzle, and every calendar date. */
interface DayFields {
    month?: number;
    day: number;
}

/** The puzzle of a mode that the fields name. Null when a field is missing or the date does not exist. */
export const puzzleFrom = (mode: Mode, { month, day, weekday }: PuzzleFields): Puzzle | null => {
    if (mode === "easy") {
        return day !== undefined && day >= 1 && day <= MAX_DAYS_IN_MONTH ? { mode, day } : null;
    }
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
    if (mode === "easy") {
        return puzzleFrom(mode, { day: match[0] });
    }
    const [monthNumber, day, weekday] = match;
    return puzzleFrom(mode, { month: monthNumber - 1, day, weekday });
};

/** The puzzle of a mode on a calendar day, by the local date of the device. */
export const puzzleOfDate = (mode: Mode, date: Date): Puzzle => {
    if (mode === "easy") {
        return { mode, day: date.getDate() };
    }
    const day = { month: date.getMonth(), day: date.getDate() };
    return mode === "hard" ? { mode, ...day, weekday: date.getDay() } : { mode, ...day };
};

/** The fields that name a puzzle in a request: the day, the month outside the easy mode, and the weekday of a hard puzzle. */
export const puzzleFields = ({ mode: _mode, ...fields }: Puzzle): DayFields & { weekday?: number } => fields;

/** True when both are on the same day. A missing month fits every month. */
export const isSameDay = (a: DayFields, b: DayFields): boolean =>
    a.day === b.day && (a.month === undefined || b.month === undefined || a.month === b.month);

/**
 * The calendar date of a puzzle. A puzzle without a month takes the current month. When that month does not have the day,
 * it is today.
 */
export const calendarDateOf = ({ month, day }: DayFields, now: Date): PuzzleDate => {
    const date = { month: month ?? now.getMonth(), day };
    return isCalendarDate(date) ? date : { month: now.getMonth(), day: now.getDate() };
};

/** The puzzles of the list that belong to the mode, with the fields of that mode. */
export const puzzlesOf = <M extends Mode>(mode: M, puzzles: readonly Puzzle[]): Array<Extract<Puzzle, { mode: M }>> =>
    puzzles.filter((puzzle): puzzle is Extract<Puzzle, { mode: M }> => puzzle.mode === mode);

/** True when both name the same puzzle of the same mode. */
export const isSamePuzzle = (a: Puzzle, b: Puzzle): boolean => puzzleKey(a) === puzzleKey(b) && a.mode === b.mode;
