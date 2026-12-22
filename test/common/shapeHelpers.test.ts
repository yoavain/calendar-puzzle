import { findFirstFilledCell, findNearestFilledCell } from "../../src/common/utils/shapeHelpers";

describe("shapeHelpers", () => {
    describe("findFirstFilledCell", () => {
        it("should return correct position when first filled cell is not at origin", () => {
            const shape = [
                [false, false],
                [false, true]
            ];
            expect(findFirstFilledCell(shape)).toEqual({ x: 1, y: 1 });
        });

        it("should return {0,0} for all-false shape", () => {
            const shape = [
                [false, false],
                [false, false]
            ];
            expect(findFirstFilledCell(shape)).toEqual({ x: 0, y: 0 });
        });

        it("should scan left-to-right, top-to-bottom", () => {
            const shape = [
                [false, true, false],
                [true, false, false]
            ];
            // (1,0) comes before (0,1) in scan order
            expect(findFirstFilledCell(shape)).toEqual({ x: 1, y: 0 });
        });
    });

    describe("findNearestFilledCell", () => {
        it("should return same cell when starting from a filled cell (distance 0)", () => {
            const shape = [
                [true, false],
                [false, true]
            ];
            expect(findNearestFilledCell(shape, 0, 0)).toEqual({ x: 0, y: 0 });
        });

        it("should break ties by top-left preference (scan order)", () => {
            // Two equidistant cells: (0,0) and (2,0), starting from (1,0)
            const shape = [
                [true, false, true]
            ];
            const result = findNearestFilledCell(shape, 1, 0);
            // Both are distance 1, but (0,0) is scanned first
            expect(result).toEqual({ x: 0, y: 0 });
        });

        it("should return null for all-false shape", () => {
            const shape = [
                [false, false],
                [false, false]
            ];
            expect(findNearestFilledCell(shape, 0, 0)).toBeNull();
        });

        it("should handle coordinates outside shape bounds", () => {
            const shape = [
                [true, false],
                [false, true]
            ];
            // Starting from (5, 5) which is outside the 2x2 shape
            const result = findNearestFilledCell(shape, 5, 5);
            // Should still find the nearest filled cell
            expect(result).not.toBeNull();
            // (1,1) is closest at Manhattan distance |5-1|+|5-1|=8
            expect(result).toEqual({ x: 1, y: 1 });
        });
    });
});
