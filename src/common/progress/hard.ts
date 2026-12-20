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
