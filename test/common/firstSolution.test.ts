import { solvedPuzzle } from "../../src/common/gameLogic";
import { initializeBoard, initializePieces } from "../../src/common/initialize";
import { HARD_MODE } from "../../src/common/modes/hard";
import { NORMAL_MODE } from "../../src/common/modes/normal";
import { findSolution } from "../../src/common/puzzleSolver";
import type { HardPuzzle } from "../../src/common/puzzle";
import { findFirstSolution } from "../../src/common/solver/firstSolution";

const puzzle = (month: number, day: number, weekday: number): HardPuzzle => ({ mode: "hard", month, day, weekday });

describe("findFirstSolution (hard mode)", () => {
    it("solves the puzzle of the video, Sat 5 Dec", () => {
        const pieces = findFirstSolution(HARD_MODE, puzzle(11, 5, 6));
        expect(pieces).not.toBeNull();
        expect(pieces!.map(p => p.id)).toEqual([2, 3, 4, 5, 6, 8, 9, 10, 11, 12]);
        expect(pieces!.every(p => p.position !== null)).toBe(true);
    });

    it("gives pieces that the solve check accepts, for every weekday of a date", () => {
        for (let weekday = 0; weekday < 7; weekday++) {
            const target = puzzle(1, 29, weekday);
            const pieces = findFirstSolution(HARD_MODE, target);
            expect(solvedPuzzle(pieces!, HARD_MODE)).toEqual(target);
        }
    });

    it("gives the same solution every time", () => {
        expect(findFirstSolution(HARD_MODE, puzzle(6, 7, 2))).toEqual(findFirstSolution(HARD_MODE, puzzle(6, 7, 2)));
    });

    it("solves the puzzle with the most solutions and the one with the fewest", () => {
        for (const target of [puzzle(5, 7, 2), puzzle(3, 6, 1)]) {
            expect(solvedPuzzle(findFirstSolution(HARD_MODE, target)!, HARD_MODE)).toEqual(target);
        }
    });

    it("finds no solution when the pieces cannot fill the board", () => {
        // Without piece 2 the pieces cover 5 cells too few
        expect(findFirstSolution({ ...HARD_MODE, pieceIds: HARD_MODE.pieceIds.slice(1) }, puzzle(0, 1, 0))).toBeNull();
    });
});

describe("solvedPuzzle", () => {
    it("rejects a hard board that is missing a piece", () => {
        const pieces = findFirstSolution(HARD_MODE, puzzle(11, 5, 6))!;
        expect(solvedPuzzle(pieces.slice(1), HARD_MODE)).toBeNull();
    });

    it("rejects a solution of another puzzle moved by one cell", () => {
        const pieces = findFirstSolution(HARD_MODE, puzzle(11, 5, 6))!;
        const moved = pieces.map((p, i) => i === 0 ? { ...p, position: { x: p.position!.x + 1, y: p.position!.y } } : p);
        expect(solvedPuzzle(moved, HARD_MODE)).toBeNull();
    });

    it("rejects the pieces of the other mode", () => {
        const date = { month: 0, day: 1 };
        const normal = findSolution(initializeBoard(date), initializePieces(), date)!.pieces;
        expect(solvedPuzzle(normal, HARD_MODE)).toBeNull();
        expect(solvedPuzzle(findFirstSolution(HARD_MODE, puzzle(0, 1, 4))!, NORMAL_MODE)).toBeNull();
        expect(solvedPuzzle(normal, NORMAL_MODE)).toEqual({ mode: "normal", ...date });
    });
});
