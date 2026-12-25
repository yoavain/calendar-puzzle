import { BOARD_WIDTH } from "../consts";
import { EASY_MAX_HINTS } from "../hintTokens";
import { dayCells } from "./cells";
import type { ModeDefinition } from "./types";

const DAY_CELLS = dayCells(0);

/**
 * The 31 days of a month on 5 rows, with 6 pieces.
 * Of all the sets in the catalogue that cover 30 cells, this one has the most solutions over the 31 days.
 */
export const EASY_MODE: ModeDefinition = {
    id: "easy",
    width: BOARD_WIDTH,
    height: 5,
    cells: DAY_CELLS,
    pieceIds: [2, 5, 6, 7, 8, 10],
    maxHints: EASY_MAX_HINTS,
    totalPuzzles: DAY_CELLS.length
};
