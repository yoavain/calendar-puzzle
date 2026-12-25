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
 * switch from the easy mode opens a board of this day in any month.
 */
export const puzzleForSwitch = (mode: Mode, current: { month?: number; day: number }, now: Date): Puzzle => {
    const saved = loadSession(mode);
    const isUnfinished = saved !== null && !saved.isSolved && saved.pieces.some(piece => piece.position !== null);
    if (isUnfinished && isSameDay(saved.date, current)) {
        return saved.date;
    }
    return CLIENT_MODES[mode].puzzleOnDate(calendarDateOf(current, now), now);
};
