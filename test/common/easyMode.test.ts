import { solvedPuzzle } from "../../src/common/gameLogic";
import { EASY_MODE } from "../../src/common/modes/easy";
import { NORMAL_MODE } from "../../src/common/modes/normal";
import { getPieceShape } from "../../src/common/pieceData";
import { findLastUnsolvedDay } from "../../src/common/progress/easy";
import type { EasyPuzzle } from "../../src/common/puzzle";
import { findFirstSolution } from "../../src/common/solver/firstSolution";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

describe("EASY_MODE", () => {
    it("has the 31 days and nothing else, and pieces that leave one cell open", () => {
        expect(EASY_MODE.cells.map(cell => cell.value)).toEqual(DAYS);
        expect(new Set(EASY_MODE.cells.map(cell => cell.kind))).toEqual(new Set(["day"]));
        expect(EASY_MODE.pieceIds.flatMap(id => getPieceShape(id).flat().filter(Boolean))).toHaveLength(30);
    });

    it("has a solution for every day, and the solve check reads the day from it", () => {
        for (const day of DAYS) {
            const puzzle: EasyPuzzle = { mode: "easy", day };
            const pieces = findFirstSolution(EASY_MODE, puzzle);
            expect(pieces).not.toBeNull();
            expect(solvedPuzzle(pieces!, EASY_MODE)).toEqual(puzzle);
        }
    });

    it("does not accept an easy solution on the normal board", () => {
        expect(solvedPuzzle(findFirstSolution(EASY_MODE, { mode: "easy", day: 1 })!, NORMAL_MODE)).toBeNull();
    });
});

describe("findLastUnsolvedDay", () => {
    it("goes back from the day, and past day 1 to day 31", () => {
        expect(findLastUnsolvedDay([14], 15)).toBe(13);
        expect(findLastUnsolvedDay([1], 1)).toBe(31);
        expect(findLastUnsolvedDay([1, 2, 31], 2)).toBe(30);
    });

    it("offers the day itself last, and nothing when every day is solved", () => {
        expect(findLastUnsolvedDay(DAYS.filter(day => day !== 15), 15)).toBe(15);
        expect(findLastUnsolvedDay(DAYS, 15)).toBeNull();
    });
});
