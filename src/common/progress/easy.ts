/**
 * Easy mode progress rules. A puzzle is a day of the month, so the days go round: day 1 follows day 31.
 */
import { MAX_DAYS_IN_MONTH } from "../consts";

/** The nearest day before `from` that is not solved, going round past day 1. Null when every day is solved. */
export const findLastUnsolvedDay = (solvedDays: readonly number[], from: number): number | null => {
    const solved = new Set(solvedDays);
    for (let back = 1; back <= MAX_DAYS_IN_MONTH; back++) {
        const day = (from - back - 1 + MAX_DAYS_IN_MONTH) % MAX_DAYS_IN_MONTH + 1;
        if (!solved.has(day)) {
            return day;
        }
    }
    return null;
};
