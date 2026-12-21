import type { Board, Piece, Position, PuzzleDate } from "./types";
import { DAYS_IN_MONTH } from "./consts";
import { NORMAL_MODE } from "./modes/normal";
import type { CellKind, ModeDefinition } from "./modes/types";
import type { Puzzle } from "./puzzle";
import { getPieceShape } from "./pieceData";
import type { PieceId } from "./pieceData";

/**
 * Get the transformed shape of a piece based on its rotation and flips
 */
export const getTransformedShape = (piece: Piece): boolean[][] => {
    const shape = getPieceShape(piece.id);
    const { rotation, isFlippedH, isFlippedV } = piece;
    let transformedShape = [...shape.map(row => [...row])];

    // Apply rotation
    if (rotation === 90 || rotation === 180 || rotation === 270) {
        const height = transformedShape.length;
        const width = transformedShape[0].length;
        
        if (rotation === 90) {
            // Rotate 90 degrees clockwise
            const rotated = Array(width).fill(null).map(() => Array(height).fill(false));
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    rotated[x][height - 1 - y] = transformedShape[y][x];
                }
            }
            transformedShape = rotated;
        }
        else if (rotation === 180) {
            // Rotate 180 degrees
            const rotated = Array(height).fill(null).map(() => Array(width).fill(false));
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    rotated[height - 1 - y][width - 1 - x] = transformedShape[y][x];
                }
            }
            transformedShape = rotated;
        }
        else if (rotation === 270) {
            // Rotate 270 degrees clockwise (or 90 degrees counter-clockwise)
            const rotated = Array(width).fill(null).map(() => Array(height).fill(false));
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    rotated[width - 1 - x][y] = transformedShape[y][x];
                }
            }
            transformedShape = rotated;
        }
    }

    // Apply horizontal flip
    if (isFlippedH) {
        transformedShape = transformedShape.map(row => [...row].reverse());
    }

    // Apply vertical flip
    if (isFlippedV) {
        transformedShape = [...transformedShape].reverse();
    }

    return transformedShape;
};

/**
 * Check if a piece placement is valid (fits on the board and doesn't overlap existing pieces)
 */
export const isValidPlacement = (board: Board, piece: Piece, position: Position, checkHighlight: boolean = false): boolean => {
    if (!piece || !position) {
        return false;
    }

    const { x, y } = position;
    const shape = getTransformedShape(piece);
    const shapeHeight = shape.length;
    const shapeWidth = shape[0].length;

    // Helper to check if a cell is part of the piece's current placement.
    // We ignore these cells to allow checking validity while moving the piece.
    const isPartOfCurrentPiece = (bx: number, by: number): boolean => {
        if (!piece.position) {
            return false;
        }
        const { x: currentX, y: currentY } = piece.position;
        const pieceX = bx - currentX;
        const pieceY = by - currentY;
        return pieceY >= 0 && pieceY < shapeHeight &&
               pieceX >= 0 && pieceX < shapeWidth &&
               shape[pieceY][pieceX];
    };

    // Check if the new position is valid
    let isValid = true;
    for (let dy = 0; dy < shapeHeight; dy++) {
        for (let dx = 0; dx < shapeWidth; dx++) {
            if (shape[dy][dx]) {
                const boardY = y + dy;
                const boardX = x + dx;

                // Check if this part of the piece is outside the board
                if (boardY >= board.length || boardX >= board[boardY].length) {
                    isValid = false;
                    break;
                }

                const cell = board[boardY][boardX];

                // If the cell is not playable, occupied, or highlighted, the placement is invalid.
                // We ignore occupancy if the cell is part of the piece's current position.
                const isOccupiedByOthers = cell.isOccupied && !isPartOfCurrentPiece(boardX, boardY);

                if (!cell.isPlayable || isOccupiedByOthers || (checkHighlight && cell.isHighlighted)) {
                    isValid = false;
                    break;
                }
            }
        }
        if (!isValid) {
            break;
        }
    }

    return isValid;
};

/**
 * Check if the pieces solve a puzzle of the mode. Returns the puzzle that the board shows, or null.
 * A solved board leaves exactly one cell of each kind open, and they make a calendar date.
 * Performs strict validation: every piece of the mode is placed once, no overlaps, no out-of-bounds.
 */
export const solvedPuzzle = (pieces: Piece[], mode: ModeDefinition): Puzzle | null => {
    // 1. Every piece of the mode must be placed, each one once
    const placed = pieces.filter(p => p.position !== null);
    if (placed.length !== mode.pieceIds.length || !mode.pieceIds.every(id => placed.some(p => p.id === id))) {
        return null;
    }

    // 2. Cover the board cell by cell. A cell that is not open is off the board or already covered.
    const open = new Map(mode.cells.map(cell => [`${cell.x},${cell.y}`, cell]));

    for (const piece of pieces) {
        if (!piece.position) {
            return null;
        }
        const shape = getTransformedShape(piece);
        for (let dy = 0; dy < shape.length; dy++) {
            for (let dx = 0; dx < shape[0].length; dx++) {
                if (shape[dy][dx] && !open.delete(`${piece.position.x + dx},${piece.position.y + dy}`)) {
                    return null;
                }
            }
        }
    }

    // 3. Exactly one cell of each kind stays open
    const found = new Map<CellKind, number>();
    for (const cell of open.values()) {
        if (found.has(cell.kind)) {
            return null;
        }
        found.set(cell.kind, cell.value);
    }
    const kinds = new Set(mode.cells.map(cell => cell.kind));
    const month = found.get("month");
    const day = found.get("day");
    const weekday = found.get("weekday");
    if (found.size !== kinds.size || month === undefined || day === undefined || day > DAYS_IN_MONTH[month]) {
        return null;
    }

    return weekday === undefined ? { mode: "normal", month, day } : { mode: "hard", month, day, weekday };
};

/**
 * For debugging and validation: Check if the pieces represent a valid solved date of the normal mode.
 * Returns the date if exactly one valid month and one day are visible, or null otherwise.
 */
export const puzzleSolvedForDate = (pieces: Piece[]): PuzzleDate | null => {
    const solved = solvedPuzzle(pieces, NORMAL_MODE);
    return solved ? { month: solved.month, day: solved.day } : null;
};

/**
 * Remove a piece from the board
 */
export const clearPieceFromBoard = (board: Board, piece: Piece): void => {
    if (!piece.position) {
        return;
    }
    
    const { x, y } = piece.position;
    const shape = getTransformedShape(piece);
    
    for (let dy = 0; dy < shape.length; dy++) {
        for (let dx = 0; dx < shape[0].length; dx++) {
            if (shape[dy][dx]) {
                const boardY = y + dy;
                const boardX = x + dx;
                
                if (boardY < board.length && boardX < board[boardY].length) {
                    board[boardY][boardX].isOccupied = false;
                }
            }
        }
    }
};

/**
 * Ids of the pieces on the board, in the order they were placed (oldest first).
 * Placed pieces without a `placedSeq` (sessions saved before it existed,
 * revealed solutions) sort first, by id.
 */
export const getPlacementOrder = (pieces: Piece[]): PieceId[] =>
    pieces
        .filter(p => p.position !== null)
        .sort((a, b) => ((a.placedSeq ?? 0) - (b.placedSeq ?? 0)) || (a.id - b.id))
        .map(p => p.id);
