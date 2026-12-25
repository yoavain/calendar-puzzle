/**
 * @jest-environment jsdom
 */
import { saveSession } from "../../src/client/hooks/useGameSession";
import { puzzleForSwitch } from "../../src/client/modes/switchPuzzle";
import type { Puzzle } from "../../src/common/puzzle";
import type { Piece } from "../../src/common/types";

// Dec 21 2026 is a Monday. The latest Dec 5 before it is a Saturday.
const NOW = new Date(2026, 11, 21, 12);
const DEC_5 = { month: 11, day: 5 };
const LATEST: Puzzle = { mode: "hard", ...DEC_5, weekday: 6 };
const OLDER: Puzzle = { mode: "hard", ...DEC_5, weekday: 2 };

const placed: Piece = { id: 2, position: { x: 0, y: 0 }, rotation: 0, isFlippedH: false, isFlippedV: false };
const inPool: Piece = { ...placed, position: null };

describe("puzzleForSwitch", () => {
    beforeEach(() => localStorage.clear());

    describe("to and from the easy mode", () => {
        it("keeps the day of a date", () => {
            expect(puzzleForSwitch("easy", DEC_5, NOW)).toEqual({ mode: "easy", day: 5 });
        });

        it("opens the day in the current month", () => {
            expect(puzzleForSwitch("normal", { day: 5 }, NOW)).toEqual({ mode: "normal", ...DEC_5 });
            expect(puzzleForSwitch("hard", { day: 5 }, NOW)).toEqual(LATEST);
        });

        it("opens today when the current month does not have the day", () => {
            expect(puzzleForSwitch("normal", { day: 31 }, new Date(2026, 1, 10, 12))).toEqual({ mode: "normal", month: 1, day: 10 });
        });

        it("opens an unfinished board of the same day in another month", () => {
            const date: Puzzle = { mode: "normal", month: 2, day: 5 };
            saveSession({ date, pieces: [placed], isSolved: false });

            expect(puzzleForSwitch("normal", { day: 5 }, NOW)).toEqual(date);
            expect(puzzleForSwitch("normal", { day: 6 }, NOW)).toEqual({ mode: "normal", month: 11, day: 6 });
        });
    });

    it("opens the latest weekday of the date without a saved board", () => {
        expect(puzzleForSwitch("hard", DEC_5, NOW)).toEqual(LATEST);
    });

    it("opens an unfinished board of the same date with its own weekday", () => {
        saveSession({ date: OLDER, pieces: [placed], isSolved: false });

        expect(puzzleForSwitch("hard", DEC_5, NOW)).toEqual(OLDER);
    });

    it.each([
        ["without a placed piece", { date: OLDER, pieces: [inPool], isSolved: false }],
        ["that is solved", { date: OLDER, pieces: [placed], isSolved: true }],
        ["of another date", { date: { ...OLDER, day: 6 }, pieces: [placed], isSolved: false }]
    ])("ignores a board %s", (_name, session) => {
        saveSession(session);

        expect(puzzleForSwitch("hard", DEC_5, NOW)).toEqual(LATEST);
    });
});
