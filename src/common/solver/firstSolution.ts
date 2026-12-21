import { getTransformedShape } from "../gameLogic";
import type { CellKind, ModeDefinition } from "../modes/types";
import type { Puzzle } from "../puzzle";
import type { Piece } from "../types";
import { uniqueTransformations } from "./placements";
import type { Transformation } from "./placements";

interface Placement {
    pieceIndex: number;
    transformation: Transformation;
    x: number;
    y: number;
    /** Board cell indexes, y * width + x */
    cells: number[];
}

/**
 * Find the first solution of a puzzle, and stop there.
 *
 * The search fills the lowest empty cell with a piece, row by row. It prunes a branch when an empty region
 * cannot be filled by any sum of the unused pieces. The order is fixed, so a puzzle always gets the same solution.
 * `dlx` lists every solution, which takes seconds in the hard mode.
 *
 * Returns every piece of the mode, placed, sorted by id. Returns null when the puzzle has no solution.
 */
export const findFirstSolution = (mode: ModeDefinition, puzzle: Puzzle): Piece[] | null => {
    const { width, height } = mode;
    const size = width * height;
    const selected: Readonly<Partial<Record<CellKind, number>>> = puzzle;

    // The cells to cover: every playable cell except the ones that name the puzzle
    const toCover = new Uint8Array(size);
    for (const cell of mode.cells) {
        toCover[cell.y * width + cell.x] = selected[cell.kind] === cell.value ? 0 : 1;
    }

    const pieces: Piece[] = mode.pieceIds.map(id => ({ id, position: null, isFlippedH: false, isFlippedV: false, rotation: 0 }));
    const pieceSizes = pieces.map(piece => getTransformedShape(piece).flat().filter(Boolean).length);

    // placements[cell]: every placement whose first cell, in reading order, is that cell
    const placements: Placement[][] = Array.from({ length: size }, () => []);
    pieces.forEach((piece, pieceIndex) => {
        for (const transformation of uniqueTransformations(piece)) {
            const shape = getTransformedShape({ ...piece, ...transformation });
            const filled: Array<[number, number]> = [];
            shape.forEach((row, dy) => row.forEach((on, dx) => on && filled.push([dx, dy])));
            const [anchorX, anchorY] = filled[0];

            for (let y = 0; y + shape.length <= height; y++) {
                for (let x = 0; x + shape[0].length <= width; x++) {
                    const cells = filled.map(([dx, dy]) => (y + dy) * width + x + dx);
                    if (cells.every(cell => toCover[cell] === 1)) {
                        placements[(y + anchorY) * width + x + anchorX].push({ pieceIndex, transformation, x, y, cells });
                    }
                }
            }
        }
    });

    // reachable[mask][n]: the pieces left in the mask can add up to n cells
    const reachable = new Map<number, Uint8Array>();
    const sumsOf = (mask: number): Uint8Array => {
        let sums = reachable.get(mask);
        if (!sums) {
            sums = new Uint8Array(size + 1);
            sums[0] = 1;
            pieceSizes.forEach((pieceSize, index) => {
                if (mask & (1 << index)) {
                    for (let n = size; n >= pieceSize; n--) {
                        if (sums![n - pieceSize]) {
                            sums![n] = 1;
                        }
                    }
                }
            });
            reachable.set(mask, sums);
        }
        return sums;
    };

    const empty = Uint8Array.from(toCover);
    const seen = new Uint8Array(size);
    const stack: number[] = [];

    /** True when every empty region can be filled with the unused pieces. */
    const regionsFit = (unused: number): boolean => {
        const sums = sumsOf(unused);
        seen.fill(0);
        for (let start = 0; start < size; start++) {
            if (!empty[start] || seen[start]) {
                continue;
            }
            let regionSize = 0;
            seen[start] = 1;
            stack.push(start);
            while (stack.length > 0) {
                const cell = stack.pop()!;
                regionSize++;
                const x = cell % width;
                const neighbours = [
                    cell >= width ? cell - width : -1,
                    cell + width < size ? cell + width : -1,
                    x > 0 ? cell - 1 : -1,
                    x < width - 1 ? cell + 1 : -1
                ];
                for (const next of neighbours) {
                    if (next >= 0 && empty[next] && !seen[next]) {
                        seen[next] = 1;
                        stack.push(next);
                    }
                }
            }
            if (!sums[regionSize]) {
                return false;
            }
        }
        return true;
    };

    const chosen: Placement[] = [];

    const search = (unused: number): boolean => {
        const first = empty.indexOf(1);
        if (first === -1) {
            return unused === 0;
        }
        for (const placement of placements[first]) {
            if (!(unused & (1 << placement.pieceIndex)) || !placement.cells.every(cell => empty[cell])) {
                continue;
            }
            placement.cells.forEach(cell => {
                empty[cell] = 0; 
            });
            chosen.push(placement);
            const left = unused & ~(1 << placement.pieceIndex);
            if (regionsFit(left) && search(left)) {
                return true;
            }
            chosen.pop();
            placement.cells.forEach(cell => {
                empty[cell] = 1; 
            });
        }
        return false;
    };

    if (!search((1 << pieces.length) - 1)) {
        return null;
    }

    return chosen
        .map(({ pieceIndex, transformation, x, y }): Piece => ({
            ...pieces[pieceIndex],
            position: { x, y },
            rotation: transformation.rotation,
            isFlippedH: transformation.isFlippedH,
            isFlippedV: transformation.isFlippedV
        }))
        .sort((a, b) => a.id - b.id);
};
