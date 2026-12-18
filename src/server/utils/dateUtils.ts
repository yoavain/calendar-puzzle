import type { PuzzleDate } from "../../common/types.js";
import { DAYS_IN_MONTH } from "../../common/consts.js";

/** False for a day that its month does not have, such as February 31. */
export const isCalendarDate = ({ month, day }: PuzzleDate): boolean => day >= 1 && day <= (DAYS_IN_MONTH[month] ?? 0);

/**
 * Validate and parse MM-DD date format to PuzzleDate
 * Returns PuzzleDate with 0-indexed month (0-11) to match JavaScript Date.getMonth()
 */
export const parseDate = (dateStr: string): PuzzleDate | null => {
    const match = dateStr.match(/^(\d{2})-(\d{2})$/);
    if (!match) {
        return null;
    }

    const monthInput = parseInt(match[1], 10); // 1-indexed from URL
    const day = parseInt(match[2], 10);

    // Validate month (1-12 in input)
    if (monthInput < 1 || monthInput > 12) {
        return null;
    }

    // Convert to 0-indexed month for PuzzleDate
    const date = { month: monthInput - 1, day };
    return isCalendarDate(date) ? date : null;
};

/**
 * Simple hash function to convert a string to a number
 */
export const hashString = (str: string): number => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & 0xFFFFFFFF; // Convert to 32-bit integer
    }
    return Math.abs(hash);
};
