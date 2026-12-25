import { BOARD_HEIGHT, BOARD_WIDTH, TOTAL_DATES } from "../consts";
import { MAX_HINTS } from "../hintTokens";
import { PIECE_IDS } from "../pieceData";
import { dayCells, MONTH_CELLS, MONTH_ROWS } from "./cells";
import type { ModeDefinition } from "./types";

/** The 7x7 month and day board with its 8 pieces. */
export const NORMAL_MODE: ModeDefinition = {
    id: "normal",
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    cells: [...MONTH_CELLS, ...dayCells(MONTH_ROWS)],
    pieceIds: PIECE_IDS,
    maxHints: MAX_HINTS,
    totalPuzzles: TOTAL_DATES
};
