import { BOARD_WIDTH, TOTAL_DATES, WEEKDAYS } from "../consts";
import { HARD_MAX_HINTS } from "../hintTokens";
import { dayCells, MONTH_CELLS, MONTH_ROWS, WEEKDAY_CELLS } from "./cells";
import type { ModeDefinition } from "./types";

/** The 7x8 board with a weekday group, and 10 pieces. Pieces 1 and 7 are not used. */
export const HARD_MODE: ModeDefinition = {
    id: "hard",
    width: BOARD_WIDTH,
    height: 8,
    cells: [...MONTH_CELLS, ...dayCells(MONTH_ROWS), ...WEEKDAY_CELLS],
    pieceIds: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12],
    maxHints: HARD_MAX_HINTS,
    // Every date has all seven weekdays: 366 x 7 = 2,562
    totalPuzzles: TOTAL_DATES * WEEKDAYS.length
};
