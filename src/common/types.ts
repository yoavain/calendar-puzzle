import { PIECE_DATA } from "./pieceData";
import type { PieceId } from "./pieceData";
import type { Puzzle } from "./puzzle";

export interface Position {
    x: number;
    y: number;
}

export interface PuzzleDate {
    month: number; // 0-11 (like JavaScript Date.getMonth())
    day: number; // 1-31 (like JavaScript Date.getDate())
}

/** Convert a Date to a PuzzleDate */
export const toPuzzleDate = (date: Date): PuzzleDate => {
    return { month: date.getMonth(), day: date.getDate() };
};

export interface Piece {
    id: PieceId;
    position: Position | null; // null when not placed on board
    isFlippedH: boolean; // Horizontal flip
    isFlippedV: boolean; // Vertical flip
    rotation: 0 | 90 | 180 | 270; // degrees
    isLocked?: boolean; // When true, piece cannot be moved or undone (used for hints)
    placedSeq?: number; // Placement order on the board (1 = first). Absent when off the board or unknown.
}

export interface EncryptedPayload {
    encryptedKey: string; // Base64
    iv: string; // Base64
    authTag: string; // Base64
    payload: string; // Base64
}

export interface BoardCell {
    x: number;
    y: number;
    content: string; // month name or day number
    isOccupied: boolean;
    isPlayable: boolean; // Add this field to mark cells that are valid for piece placement
    isHighlighted: boolean; // Indicates if this cell is the current day or month
}

export type Board = BoardCell[][];

export interface GameState {
    board: Board;
    pieces: Piece[];
    selectedPieceId: PieceId | null;
    /** The puzzle on the board. It carries its mode. */
    currentDate: Puzzle;
    isSolved: boolean;
    solutionRevealed: boolean; // When true, puzzle was solved via solution button (not by user)
}

export interface DragItem {
    pieceId: PieceId;
    /** Anchor cell X offset within the piece shape (set during board drag). */
    cellX?: number;
    /** Anchor cell Y offset within the piece shape (set during board drag). */
    cellY?: number;
}

export function isDragItem(obj: unknown): obj is DragItem {
    return (
        (typeof obj === "object") &&
        (obj !== null) &&
        (typeof (obj as DragItem).pieceId === "number") &&
        ((obj as DragItem).pieceId in PIECE_DATA)
    );
}

export interface GameHistory {
    past: GameState[];
    present: GameState;
    future: GameState[];
}

export interface GameStateAction {
    type: "PLACE_PIECE" | "REMOVE_PIECE" | "ROTATE_PIECE" | "FLIP_PIECE_H" | "FLIP_PIECE_V" | "SELECT_PIECE" | "SOLVE_PUZZLE" | "RESET_BOARD";
    pieceId?: PieceId;
    position?: Position;
}
