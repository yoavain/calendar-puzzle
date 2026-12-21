/**
 * Constant data for puzzle pieces.
 * This module contains only the shape data (pure game logic).
 * Colors are in the client layer (src/client/utils/pieceColors.ts).
 */

export interface PieceData {
    shape: boolean[][];
}

export type PieceId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/**
 * The pieces of the normal mode. A mode names its own ids in `modes/`.
 */
export const PIECE_IDS: PieceId[] = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Constant data for the catalogue of 12 puzzle pieces.
 * Each piece has a unique shape. Ids 1-8 belong to the normal mode. Hard mode uses 2-6 and 8-12.
 */
export const PIECE_DATA: Record<PieceId, PieceData> = {
    1: {
        shape: [
            [true, false],
            [true, false],
            [true, true],
            [true, false]
        ]
    },
    2: {
        shape: [
            [true, true, true],
            [true, false, true]
        ]
    },
    3: {
        shape: [
            [true, false, false],
            [true, true, true],
            [false, false, true]
        ]
    },
    4: {
        shape: [
            [false, true],
            [false, true],
            [true, true],
            [true, false]
        ]
    },
    5: {
        shape: [
            [false, true],
            [true, true],
            [true, true]
        ]
    },
    6: {
        shape: [
            [false, false, true],
            [false, false, true],
            [true, true, true]
        ]
    },
    7: {
        shape: [
            [true, true],
            [true, true],
            [true, true]
        ]
    },
    8: {
        shape: [
            [true, false],
            [true, false],
            [true, false],
            [true, true]
        ]
    },
    9: {
        shape: [
            [true, true, true, true]
        ]
    },
    10: {
        shape: [
            [true, true, true],
            [true, false, false]
        ]
    },
    11: {
        shape: [
            [true, true, false],
            [false, true, true]
        ]
    },
    12: {
        shape: [
            [true, true, true],
            [false, true, false],
            [false, true, false]
        ]
    }
};

/**
 * Get the base shape for a piece by ID.
 * @param id - Piece ID (1-12)
 * @returns The boolean grid representing the piece shape
 */
export const getPieceShape = (id: PieceId): boolean[][] =>
    PIECE_DATA[id].shape;
