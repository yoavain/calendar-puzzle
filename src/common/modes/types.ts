import type { PieceId } from "../pieceData";

export type Mode = "normal";

/** What a cell names. A solved puzzle leaves exactly one cell of each kind open. */
export type CellKind = "month" | "day";

export interface ModeCell {
    x: number;
    y: number;
    kind: CellKind;
    /** Equals the puzzle's field of the same name as `kind` when the cell stays open. */
    value: number;
    label: string;
}

export interface ModeDefinition {
    id: Mode;
    width: number;
    height: number;
    /** The playable cells. Every other position of the grid is off the board. */
    cells: readonly ModeCell[];
    pieceIds: readonly PieceId[];
}
