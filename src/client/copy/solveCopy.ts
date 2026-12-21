import { MONTHS, WEEKDAYS } from "../../common/consts";
import type { PuzzleDate } from "../../common/types";

/** A date in words, such as "Feb 20". A hard puzzle has its weekday first: "Sat, Dec 5". */
export const formatDayName = (date: PuzzleDate & { weekday?: number }): string => {
    const name = `${MONTHS[date.month]} ${date.day}`;
    return date.weekday === undefined ? name : `${WEEKDAYS[date.weekday]}, ${name}`;
};

export const SOLVE_COPY = {
    solvedTitle: (date: PuzzleDate & { weekday?: number }) => `${formatDayName(date)} solved`,
    playDate: (date: PuzzleDate & { weekday?: number }) => `Play ${formatDayName(date)}`,
    /** Offers today's puzzle of the other mode. */
    playTodayIn: (modeLabel: string) => `Try today's ${modeLabel}`,
    solvedTodayNotice: "You've solved today's puzzle."
};
