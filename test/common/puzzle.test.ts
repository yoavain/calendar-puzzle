import { puzzleKey } from "../../src/common/puzzle";

describe("puzzleKey", () => {
    // The key is the solution cache key and the seed of the hint order. A change moves every hint.
    it("formats a normal puzzle as MM-DD", () => {
        expect(puzzleKey({ mode: "normal", month: 0, day: 1 })).toBe("01-01");
        expect(puzzleKey({ mode: "normal", month: 11, day: 31 })).toBe("12-31");
        expect(puzzleKey({ mode: "normal", month: 1, day: 29 })).toBe("02-29");
    });
});
