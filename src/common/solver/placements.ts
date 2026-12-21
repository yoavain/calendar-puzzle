import { getTransformedShape } from "../gameLogic";
import type { Piece } from "../types";

export type Transformation = Omit<Piece, "shape" | "id" | "color">;

/**
 * The orientations of a piece that differ in shape, in a fixed order:
 * rotations 0, 90, 180, 270, each with the horizontal flip off and on, each with the vertical flip off and on.
 * Both solvers use this order, so the first solution of a puzzle never depends on which one runs.
 */
export const uniqueTransformations = (piece: Piece): Transformation[] => {
    const transformations = new Set<string>();
    const results: Transformation[] = [];
    const rotations: (0 | 90 | 180 | 270)[] = [0, 90, 180, 270];

    for (const rotation of rotations) {
        for (const isFlippedH of [false, true]) {
            for (const isFlippedV of [false, true]) {
                const tempPiece = { ...piece, rotation, isFlippedH, isFlippedV };
                const shape = getTransformedShape(tempPiece);
                const shapeString = shape.map(r => r.map(c => c ? "1" : "0").join("")).join("|");

                if (!transformations.has(shapeString)) {
                    transformations.add(shapeString);
                    results.push({ rotation, isFlippedH, isFlippedV, position: null });
                }
            }
        }
    }
    return results;
};
