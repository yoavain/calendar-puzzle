/**
 * Hard mode progress rules, shared by server and client.
 *
 * A streak day is a real calendar day on which the player solved that day's puzzle. The device date,
 * as YYYY-MM-DD, names that day. The year is only used to find the weekday. It is never stored with a puzzle.
 */
import type { HardPuzzle } from "../puzzle";

const DAY_MS = 24 * 60 * 60 * 1000;

const SOLVED_ON = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The date as a UTC timestamp, or null when the text is not a real calendar date. */
const toUtc = (solvedOn: string): number | null => {
    const match = SOLVED_ON.exec(solvedOn);
    if (!match) {
        return null;
    }
    const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
    const time = Date.UTC(year, month, day);
    const date = new Date(time);
    // A date such as 2026-02-31 rolls over into March, so it does not match the parts
    return date.getUTCFullYear() === year && date.getUTCMonth() === month && date.getUTCDate() === day ? time : null;
};

/** A real calendar date in YYYY-MM-DD form. */
export const isSolvedOn = (solvedOn: string): boolean => toUtc(solvedOn) !== null;

/** The date as YYYY-MM-DD for a JavaScript Date, in the local time zone of the device. */
export const toSolvedOn = (date: Date): string =>
    `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** True when the solve day is the day that the puzzle names: same month, day and weekday. */
export const isStreakDay = (puzzle: HardPuzzle, solvedOn: string): boolean => {
    const time = toUtc(solvedOn);
    if (time === null) {
        return false;
    }
    const date = new Date(time);
    return date.getUTCMonth() === puzzle.month && date.getUTCDate() === puzzle.day && date.getUTCDay() === puzzle.weekday;
};

/**
 * True when the solve day cannot exist on any device yet. Device time zones run from UTC-12 to UTC+14,
 * so the device date is at most one day ahead of the UTC date of the server.
 */
export const isBeyondTomorrow = (solvedOn: string, nowMs: number): boolean => {
    const time = toUtc(solvedOn);
    if (time === null) {
        return true;
    }
    const todayUtc = Math.floor(nowMs / DAY_MS) * DAY_MS;
    return time > todayUtc + DAY_MS;
};

// ─── Which puzzle, and which are left ────────────────────────────────────────

const DAYS_IN_400_YEARS = 146097;

/** The date of the day, in UTC, as the puzzle that names it. */
const puzzleOfUtc = (time: number): HardPuzzle => {
    const date = new Date(time);
    return { mode: "hard", month: date.getUTCMonth(), day: date.getUTCDate(), weekday: date.getUTCDay() };
};

/** The puzzle key of a hard puzzle, for set lookups. */
const keyOf = (puzzle: HardPuzzle): string => `${puzzle.month}-${puzzle.day}-${puzzle.weekday}`;

/** The day of the device as a UTC timestamp, so that day steps do not depend on the time zone. */
const todayUtc = (now: Date): number => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

/**
 * The weekday of the latest time that the date occurred, today included.
 * Feb 29 goes back to the last leap year. A date later in the year goes back to last year.
 */
export const latestWeekdayOf = (date: { month: number; day: number }, now: Date): number => {
    const today = todayUtc(now);
    // Feb 29 comes at most 8 years apart, around a year such as 2100 that is not a leap year
    for (let year = now.getFullYear(); year > now.getFullYear() - 9; year--) {
        const time = Date.UTC(year, date.month, date.day);
        const candidate = new Date(time);
        if (candidate.getUTCMonth() === date.month && time <= today) {
            return candidate.getUTCDay();
        }
    }
    throw new Error(`No such date: ${date.month}-${date.day}`);
};

/** The hard puzzle that opens for a date: the weekday of its latest occurrence. */
export const hardPuzzleOf = (date: { month: number; day: number }, now: Date): HardPuzzle => ({
    mode: "hard", month: date.month, day: date.day, weekday: latestWeekdayOf(date, now)
});

/**
 * The most recent past day, with its real weekday, whose puzzle is not solved. Null when every puzzle is solved.
 * It starts at yesterday and goes back. A cycle of 400 years holds all 2,562 puzzles, so the search ends there.
 */
export const findLastUnsolvedHardPuzzle = (solved: readonly HardPuzzle[], now: Date): HardPuzzle | null => {
    const solvedKeys = new Set(solved.map(keyOf));
    const today = todayUtc(now);
    for (let back = 1; back <= DAYS_IN_400_YEARS; back++) {
        const puzzle = puzzleOfUtc(today - back * DAY_MS);
        if (!solvedKeys.has(keyOf(puzzle))) {
            return puzzle;
        }
    }
    return null;
};

/** The streak of real days. A streak is current when it ends today or yesterday. */
export const calculateHardStreaks = (streakDays: readonly string[], now: Date): { current: number; max: number } => {
    const days = Array.from(new Set(streakDays.flatMap(day => toUtc(day) ?? []))).sort((a, b) => a - b);
    if (days.length === 0) {
        return { current: 0, max: 0 };
    }

    let max = 1;
    let run = 1;
    for (let index = 1; index < days.length; index++) {
        run = days[index] - days[index - 1] === DAY_MS ? run + 1 : 1;
        max = Math.max(max, run);
    }

    const solved = new Set(days);
    const today = todayUtc(now);
    let cursor = solved.has(today) ? today : solved.has(today - DAY_MS) ? today - DAY_MS : null;
    let current = 0;
    while (cursor !== null && solved.has(cursor)) {
        current++;
        cursor -= DAY_MS;
    }
    return { current, max };
};
