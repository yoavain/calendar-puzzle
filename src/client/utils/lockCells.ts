import type { Piece } from "../../common/types";
import { getTransformedShape } from "../../common/gameLogic";

/**
 * The board cells that show the lock of a hint piece, as `x,y` keys: for each locked piece, the filled cell nearest
 * to the middle of its cells. Of two equally near cells it takes the lower one, then the right one.
 *
 * The solution view locks every piece. No piece is a hint there, so it has no lock. A board where all pieces are
 * locked is that view after a reload: hints never place the last piece.
 */
export const lockCells = (pieces: readonly Piece[], solutionRevealed = false): Set<string> => {
    const cells = new Set<string>();
    if (solutionRevealed || pieces.every(piece => piece.isLocked)) {
        return cells;
    }
    for (const piece of pieces) {
        if (!piece.isLocked || !piece.position) {
            continue;
        }
        const filled = getTransformedShape(piece).flatMap((row, y) => row.flatMap((isFilled, x) => (isFilled ? [{ x, y }] : [])));
        const middleX = filled.reduce((sum, cell) => sum + cell.x, 0) / filled.length;
        const middleY = filled.reduce((sum, cell) => sum + cell.y, 0) / filled.length;
        const distance = (cell: { x: number; y: number }) => (cell.x - middleX) ** 2 + (cell.y - middleY) ** 2;
        // The list is in reading order, so the last of the nearest cells wins. The margin absorbs rounding.
        const middle = filled.reduce((best, cell) => (distance(cell) <= distance(best) + 1e-9 ? cell : best));
        cells.add(`${piece.position.x + middle.x},${piece.position.y + middle.y}`);
    }
    return cells;
};
