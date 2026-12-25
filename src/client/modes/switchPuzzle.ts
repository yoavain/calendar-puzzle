import type { Mode } from "../../common/modes/types";
import { calendarDateOf, isSameDay } from "../../common/puzzle";
import type { Puzzle } from "../../common/puzzle";
import { loadSession } from "../hooks/useGameSession";
import { CLIENT_MODES } from "./clientModes";

/**
 * The puzzle that the mode switch opens: the same month and day in the other mode. The easy mode keeps the day only.
 * A switch away from it takes the current month, or today when that month does not have the day.
 * When that mode holds an unfinished board of this date, the switch opens its puzzle. A hard board can have a
 * weekday that is not the latest one, and two taps on the switch must not replace that board. For the same reason, a
 * switch from the easy mode opens a board of this day in any month. A guest has no date picker to leave another month
 * with, so for a guest the board must be of the date that the switch opens.
 */
export const puzzleForSwitch = (mode: Mode, current: { month?: number; day: number }, now: Date, canPickDate: boolean): Puzzle => {
    const saved = loadSession(mode);
    const isUnfinished = saved !== null && !saved.isSolved && saved.pieces.some(piece => piece.position !== null);
    const opened = calendarDateOf(current, now);
    if (isUnfinished && isSameDay(saved.date, canPickDate ? current : opened)) {
        return saved.date;
    }
    return CLIENT_MODES[mode].puzzleOnDate(opened, now);
};
