import { parsePuzzleKey, puzzleFrom, puzzleKey } from "../../src/common/puzzle";

describe("puzzleKey", () => {
    // The key is the solution cache key and the seed of the hint order. A change moves every hint.
    it("formats a normal puzzle as MM-DD", () => {
        expect(puzzleKey({ mode: "normal", month: 0, day: 1 })).toBe("01-01");
        expect(puzzleKey({ mode: "normal", month: 11, day: 31 })).toBe("12-31");
        expect(puzzleKey({ mode: "normal", month: 1, day: 29 })).toBe("02-29");
    });
});

describe("puzzleKey of a hard puzzle", () => {
    // The key seeds the hint order of a hard puzzle. A change moves every hint.
    it("adds the weekday to the date", () => {
        expect(puzzleKey({ mode: "hard", month: 11, day: 5, weekday: 6 })).toBe("12-05-6");
        expect(puzzleKey({ mode: "hard", month: 0, day: 1, weekday: 0 })).toBe("01-01-0");
    });
});

describe("puzzleFrom", () => {
    it("reads only the fields of the mode", () => {
        expect(puzzleFrom("normal", { month: 11, day: 5, weekday: 6 })).toEqual({ mode: "normal", month: 11, day: 5 });
        expect(puzzleFrom("hard", { month: 11, day: 5, weekday: 6 })).toEqual({ mode: "hard", month: 11, day: 5, weekday: 6 });
    });

    it("gives null when a field of the mode is missing", () => {
        expect(puzzleFrom("normal", { day: 5 })).toBeNull();
        expect(puzzleFrom("hard", { month: 11, day: 5 })).toBeNull();
    });

    it("gives null for a date that does not exist", () => {
        expect(puzzleFrom("normal", { month: 1, day: 30 })).toBeNull();
        expect(puzzleFrom("normal", { month: 12, day: 1 })).toBeNull();
    });
});

describe("parsePuzzleKey", () => {
    it("reads a normal key", () => {
        expect(parsePuzzleKey("normal", "02-29")).toEqual({ mode: "normal", month: 1, day: 29 });
    });

    it("reads a hard key", () => {
        expect(parsePuzzleKey("hard", "12-05-6")).toEqual({ mode: "hard", month: 11, day: 5, weekday: 6 });
    });

    it("gives back the key that it was given", () => {
        const puzzle = { mode: "hard", month: 3, day: 30, weekday: 0 } as const;
        expect(parsePuzzleKey("hard", puzzleKey(puzzle))).toEqual(puzzle);
    });

    it.each([
        ["normal", "12-05-6"],
        ["hard", "12-05"],
        ["hard", "12-05-7"],
        ["normal", "02-30"],
        ["hard", "13-01-1"],
        ["normal", "1-1"],
        ["hard", ""]
    ] as const)("rejects %s key %p", (mode, key) => {
        expect(parsePuzzleKey(mode, key)).toBeNull();
    });
});
