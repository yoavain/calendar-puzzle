import { BOARD_HEIGHT, BOARD_WIDTH, DAYS_LAYOUT, MONTHS } from "../consts";
import { PIECE_IDS } from "../pieceData";
import type { ModeCell, ModeDefinition } from "./types";

const MONTHS_PER_ROW = 6;
const FIRST_DAY_ROW = 2;

const monthCells: ModeCell[] = MONTHS.map((label, value) => ({
    x: value % MONTHS_PER_ROW,
    y: Math.floor(value / MONTHS_PER_ROW),
    kind: "month",
    value,
    label
}));

const dayCells: ModeCell[] = DAYS_LAYOUT.flatMap((row, rowIndex) => row.map((day, x): ModeCell => ({
    x,
    y: FIRST_DAY_ROW + rowIndex,
    kind: "day",
    value: day,
    label: String(day)
})));

/** The 7x7 month and day board with its 8 pieces. */
export const NORMAL_MODE: ModeDefinition = {
    id: "normal",
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    cells: [...monthCells, ...dayCells],
    pieceIds: PIECE_IDS
};
