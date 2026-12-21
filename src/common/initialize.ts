import type { Board, GameState, Piece, PuzzleDate } from "./types";
import { toPuzzleDate } from "./types";
import { NORMAL_MODE } from "./modes/normal";
import { modeOf } from "./modes/index";
import type { CellKind, ModeDefinition } from "./modes/types";
import type { Puzzle } from "./puzzle";

/** Build the empty board of a mode. `selected` names the cells that stay open. */
const buildBoard = (mode: ModeDefinition, selected: Readonly<Partial<Record<CellKind, number>>>): Board => {
    const board: Board = Array.from({ length: mode.height }, (_, y) =>
        Array.from({ length: mode.width }, (_, x) => ({
            x,
            y,
            content: "",
            isOccupied: false,
            isPlayable: false,
            isHighlighted: false
        }))
    );

    for (const { x, y, kind, value, label } of mode.cells) {
        board[y][x] = { x, y, content: label, isOccupied: false, isPlayable: true, isHighlighted: selected[kind] === value };
    }

    return board;
};

/**
 * Initialize the game board with month and day cells.
 */
export const initializeBoard = (puzzleDate: PuzzleDate): Board => buildBoard(NORMAL_MODE, puzzleDate);

/** The empty board of a puzzle of any mode. */
export const initializePuzzleBoard = (puzzle: Puzzle): Board => buildBoard(modeOf(puzzle), puzzle);

/**
 * Initialize the pieces of a mode with default state.
 * Shape data is accessed via PIECE_DATA when needed.
 */
export const initializeModePieces = (mode: ModeDefinition): Piece[] => {
    return mode.pieceIds.map(id => ({
        id,
        position: null,
        isFlippedH: false,
        isFlippedV: false,
        rotation: 0 as const
    }));
};

/**
 * Initialize the pieces of the normal mode with default state.
 */
export const initializePieces = (): Piece[] => {
    return NORMAL_MODE.pieceIds.map(id => ({
        id,
        position: null,
        isFlippedH: false,
        isFlippedV: false,
        rotation: 0 as const
    }));
};

/** The empty game of a puzzle of any mode. */
export const initializePuzzleGame = (puzzle: Puzzle): GameState => ({
    board: initializePuzzleBoard(puzzle),
    pieces: initializeModePieces(modeOf(puzzle)),
    selectedPieceId: null,
    currentDate: puzzle,
    isSolved: false,
    solutionRevealed: false
});

/**
 * Initialize the game state of the normal mode.
 * Converts JavaScript Date to PuzzleDate once at initialization.
 */
export const initializeGame = (date: Date = new Date()): GameState =>
    initializePuzzleGame({ mode: "normal", ...toPuzzleDate(date) });
