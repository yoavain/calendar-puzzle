import type { Mode } from "../../common/modes/types";
import type { Puzzle } from "../../common/puzzle";
import type { PuzzleDate } from "../../common/types";
import { loadSession } from "../hooks/useGameSession";
import { CLIENT_MODES } from "./clientModes";

/**
 * The puzzle that the mode switch opens: the same month and day in the other mode.
 * When that mode holds an unfinished board of this date, the switch opens its puzzle. A hard board can have a
 * weekday that is not the latest one, and two taps on the switch must not replace that board.
 */
export const puzzleForSwitch = (mode: Mode, current: PuzzleDate, now: Date): Puzzle => {
    const saved = loadSession(mode);
    const isUnfinished = saved !== null && !saved.isSolved && saved.pieces.some(piece => piece.position !== null);
    if (isUnfinished && saved.date.month === current.month && saved.date.day === current.day) {
        return saved.date;
    }
    return CLIENT_MODES[mode].puzzleOnDate(current, now);
};
