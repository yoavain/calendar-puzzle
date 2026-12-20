import { isBeyondTomorrow, isSolvedOn, isStreakDay, toSolvedOn } from "../../src/common/progress/hard";
import type { HardPuzzle } from "../../src/common/puzzle";

const SAT_DEC_5: HardPuzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };

describe("isSolvedOn", () => {
    it("accepts a real date", () => {
        expect(isSolvedOn("2026-12-05")).toBe(true);
        expect(isSolvedOn("2028-02-29")).toBe(true);
    });

    it.each(["2026-02-29", "2026-02-31", "2026-13-01", "2026-00-10", "2026-12-5", "26-12-05", "2026/12/05", "", "2026-12-05T00:00"])(
        "rejects %p",
        (text) => expect(isSolvedOn(text)).toBe(false)
    );
});

describe("isStreakDay", () => {
    it("is true on the day that the puzzle names, in any year with that weekday", () => {
        expect(isStreakDay(SAT_DEC_5, "2026-12-05")).toBe(true); // Saturday
        expect(isStreakDay(SAT_DEC_5, "2020-12-05")).toBe(true); // Saturday again
    });

    it("is false when the weekday differs, even on the same month and day", () => {
        expect(isStreakDay(SAT_DEC_5, "2025-12-05")).toBe(false); // Friday
    });

    it("is false on another day, even with the same weekday", () => {
        expect(isStreakDay(SAT_DEC_5, "2026-12-12")).toBe(false);
    });

    it("finds the weekday in UTC, whatever the time zone of the server", () => {
        // 2026-12-05 is a Saturday. A local-time parse west of UTC would answer Friday.
        expect(isStreakDay({ ...SAT_DEC_5, weekday: 5 }, "2026-12-05")).toBe(false);
    });

    it("has no streak day for Feb 29 in a year without it", () => {
        const feb29: HardPuzzle = { mode: "hard", month: 1, day: 29, weekday: 2 };
        expect(isStreakDay(feb29, "2028-02-29")).toBe(true); // Tuesday
        expect(isStreakDay(feb29, "2027-03-01")).toBe(false);
    });

    it("is false for text that is not a date", () => {
        expect(isStreakDay(SAT_DEC_5, "2026-12-35")).toBe(false);
    });
});

describe("isBeyondTomorrow", () => {
    const now = Date.UTC(2026, 11, 20, 23, 30); // 20 Dec, 23:30 UTC

    it("allows yesterday, today and tomorrow, because of the time zones", () => {
        expect(isBeyondTomorrow("2026-12-19", now)).toBe(false);
        expect(isBeyondTomorrow("2026-12-20", now)).toBe(false);
        expect(isBeyondTomorrow("2026-12-21", now)).toBe(false);
    });

    it("rejects the day after tomorrow", () => {
        expect(isBeyondTomorrow("2026-12-22", now)).toBe(true);
    });

    it("allows a late save from a long time ago", () => {
        expect(isBeyondTomorrow("2020-01-01", now)).toBe(false);
    });

    it("rejects text that is not a date", () => {
        expect(isBeyondTomorrow("2026-02-31", now)).toBe(true);
    });
});

describe("toSolvedOn", () => {
    it("writes the local date of the device as YYYY-MM-DD", () => {
        expect(toSolvedOn(new Date(2026, 0, 2, 23, 59))).toBe("2026-01-02");
        expect(toSolvedOn(new Date(2026, 11, 31, 0, 1))).toBe("2026-12-31");
    });
});
