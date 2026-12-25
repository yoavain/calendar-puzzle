import { DAYS_LAYOUT, MONTHS, WEEKDAYS } from "../consts";
import type { ModeCell } from "./types";

const MONTHS_PER_ROW = 6;

/** The rows that the months take. On a board with months, the days start below them. */
export const MONTH_ROWS = MONTHS.length / MONTHS_PER_ROW;

/** Two rows of six, at the top of a board with months. */
export const MONTH_CELLS: readonly ModeCell[] = MONTHS.map((label, value) => ({
    x: value % MONTHS_PER_ROW,
    y: Math.floor(value / MONTHS_PER_ROW),
    kind: "month",
    value,
    label
}));

/** Rows of seven, from the given row of the board. The last row holds 29, 30 and 31. */
export const dayCells = (firstRow: number): readonly ModeCell[] => DAYS_LAYOUT.flatMap((row, rowIndex) => row.map((day, x): ModeCell => ({
    x,
    y: firstRow + rowIndex,
    kind: "day",
    value: day,
    label: String(day)
})));

/** Sun to Wed finish row 6. Thu to Sat make row 7. */
const WEEKDAY_POSITIONS: ReadonlyArray<readonly [number, number]> = [[3, 6], [4, 6], [5, 6], [6, 6], [4, 7], [5, 7], [6, 7]];

export const WEEKDAY_CELLS: readonly ModeCell[] = WEEKDAYS.map((label, value) => ({
    x: WEEKDAY_POSITIONS[value][0],
    y: WEEKDAY_POSITIONS[value][1],
    kind: "weekday",
    value,
    label
}));
