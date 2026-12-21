import { useMemo, useRef } from "react";
import type { Board as BoardType, Piece as PieceType } from "../../common/types";
import { getTransformedShape } from "../../common/gameLogic";
import { REVEAL_MS } from "../components/Board.styled";
import { useMode } from "../modes/ModeContext";
import { woodNeighbours, type WoodNeighbours } from "../theme/wood";

/** The placed piece on each cell of the board, or `undefined` where no piece lies. Indexed `[y][x]`. */
export type PieceGrid = (PieceType | undefined)[][];

/**
 * Builds the grid of placed pieces once for each change of the pieces. A cell asks for its own piece and for the
 * pieces of its neighbours, so a search through all pieces for each ask would cost too much.
 */
export const usePieceGrid = (board: BoardType, pieces: readonly PieceType[]): PieceGrid => useMemo(() => {
    const grid: PieceGrid = board.map(row => row.map(() => undefined));
    for (const piece of pieces) {
        if (!piece.position) {
            continue;
        }
        const { x: left, y: top } = piece.position;
        getTransformedShape(piece).forEach((shapeRow, shapeY) => shapeRow.forEach((filled, shapeX) => {
            const row = grid[top + shapeY];
            if (filled && row) {
                row[left + shapeX] ??= piece;
            }
        }));
    }
    return grid;
}, [board, pieces]);

/**
 * The board cells that show the lock of a hint piece, as `x,y` keys: for each locked piece, the filled cell nearest
 * to the middle of its cells. Of two equally near cells it takes the lower one, then the right one.
 *
 * The solution view locks every piece. No piece is a hint there, so it has no lock. A board where all pieces are
 * locked is that view after a reload: hints never place the last piece.
 */
export const lockCells = (pieces: readonly PieceType[], solutionRevealed = false): Set<string> => {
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

interface CellWoodProps {
    cellX: number;
    cellY: number;
    neighbours?: WoodNeighbours;
    verticalGrain?: boolean;
}

/** The props that make a board cell look like a part of its piece: where the cell is, which sides touch the piece, and the grain. */
export const cellWoodProps = (grid: PieceGrid, piece: PieceType | undefined, x: number, y: number): CellWoodProps => ({
    cellX: x,
    cellY: y,
    neighbours: piece ? woodNeighbours((dx, dy) => grid[y + dy]?.[x + dx]?.id === piece.id) : undefined,
    verticalGrain: !!piece && piece.rotation % 180 !== 0
});

/**
 * The delay of the fade that shows a cell. A board that arrives by the flip between modes shows its tiles at once,
 * because they would fade in while the board turns. The delay is fixed for the life of the board, so a change of
 * the delay cannot restart the fade.
 *
 * @param stagger Delay for each step away from the top-left corner, in ms. Zero shows all cells together.
 */
export const useRevealDelay = (stagger: number): ((x: number, y: number) => string) => {
    const { flip } = useMode();
    const arrivedByFlip = useRef(flip === "in").current;
    return (x, y) => (arrivedByFlip ? `-${REVEAL_MS}ms` : `${(x + y) * stagger}ms`);
};
