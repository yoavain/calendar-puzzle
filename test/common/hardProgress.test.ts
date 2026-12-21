import {
    calculateHardStreaks,
    findLastUnsolvedHardPuzzle,
    hardPuzzleOf,
    isBeyondTomorrow,
    isSolvedOn,
    isStreakDay,
    latestWeekdayOf,
    toSolvedOn
} from "../../src/common/progress/hard";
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

describe("latestWeekdayOf", () => {
    // 2026-12-21 is a Monday
    const NOW = new Date(2026, 11, 21);

    it("takes the weekday of today for today's date", () => {
        expect(latestWeekdayOf({ month: 11, day: 21 }, NOW)).toBe(1);
    });

    it("takes the weekday of this year for a date that has passed", () => {
        expect(latestWeekdayOf({ month: 11, day: 5 }, NOW)).toBe(6); // Sat, 2026-12-05
    });

    it("takes the weekday of last year for a date that comes later this year", () => {
        expect(latestWeekdayOf({ month: 11, day: 22 }, NOW)).toBe(1); // Mon, 2025-12-22
        expect(latestWeekdayOf({ month: 11, day: 31 }, NOW)).toBe(3); // Wed, 2025-12-31
    });

    it("takes the weekday of the last leap year for Feb 29", () => {
        expect(latestWeekdayOf({ month: 1, day: 29 }, NOW)).toBe(4); // Thu, 2024-02-29
    });

    it("takes this year's Feb 29 once it has passed", () => {
        expect(latestWeekdayOf({ month: 1, day: 29 }, new Date(2028, 2, 1))).toBe(2); // Tue, 2028-02-29
        expect(latestWeekdayOf({ month: 1, day: 29 }, new Date(2028, 1, 29))).toBe(2);
        expect(latestWeekdayOf({ month: 1, day: 29 }, new Date(2028, 1, 28))).toBe(4); // still 2024
    });

    it("finds Feb 29 across the gap of 8 years around 2100", () => {
        expect(latestWeekdayOf({ month: 1, day: 29 }, new Date(2103, 5, 1))).toBe(3); // Wed, 2096-02-29
    });

    it("builds the puzzle from it", () => {
        expect(hardPuzzleOf({ month: 11, day: 5 }, NOW)).toEqual({ mode: "hard", month: 11, day: 5, weekday: 6 });
    });
});

describe("findLastUnsolvedHardPuzzle", () => {
    const NOW = new Date(2026, 11, 21); // Monday

    it("is yesterday, with its real weekday, when nothing is solved", () => {
        expect(findLastUnsolvedHardPuzzle([], NOW)).toEqual({ mode: "hard", month: 11, day: 20, weekday: 0 });
    });

    it("skips the days that are solved, and does not offer today", () => {
        const solved: HardPuzzle[] = [
            { mode: "hard", month: 11, day: 20, weekday: 0 },
            { mode: "hard", month: 11, day: 19, weekday: 6 },
            { mode: "hard", month: 11, day: 21, weekday: 1 }
        ];
        expect(findLastUnsolvedHardPuzzle(solved, NOW)).toEqual({ mode: "hard", month: 11, day: 18, weekday: 5 });
    });

    it("does not count the same date with another weekday as solved", () => {
        const solved: HardPuzzle[] = [{ mode: "hard", month: 11, day: 20, weekday: 3 }];
        expect(findLastUnsolvedHardPuzzle(solved, NOW)).toEqual({ mode: "hard", month: 11, day: 20, weekday: 0 });
    });

    it("goes back over the year change", () => {
        expect(findLastUnsolvedHardPuzzle([], new Date(2027, 0, 1))).toEqual({ mode: "hard", month: 11, day: 31, weekday: 4 });
    });

    it("is null when every puzzle is solved", () => {
        const all: HardPuzzle[] = [];
        for (let time = Date.UTC(2000, 0, 1); time < Date.UTC(2400, 0, 1); time += 24 * 60 * 60 * 1000) {
            const date = new Date(time);
            all.push({ mode: "hard", month: date.getUTCMonth(), day: date.getUTCDate(), weekday: date.getUTCDay() });
        }
        expect(findLastUnsolvedHardPuzzle(all, NOW)).toBeNull();
        expect(new Set(all.map(puzzle => `${puzzle.month}-${puzzle.day}-${puzzle.weekday}`)).size).toBe(2562);
    });
});

describe("calculateHardStreaks", () => {
    const NOW = new Date(2026, 11, 21);

    it("is zero without streak days", () => {
        expect(calculateHardStreaks([], NOW)).toEqual({ current: 0, max: 0 });
    });

    it("counts a run that ends today", () => {
        expect(calculateHardStreaks(["2026-12-19", "2026-12-20", "2026-12-21"], NOW)).toEqual({ current: 3, max: 3 });
    });

    it("keeps a run that ends yesterday as current", () => {
        expect(calculateHardStreaks(["2026-12-19", "2026-12-20"], NOW)).toEqual({ current: 2, max: 2 });
    });

    it("ends a run that stopped before yesterday", () => {
        expect(calculateHardStreaks(["2026-12-17", "2026-12-18", "2026-12-19"], NOW)).toEqual({ current: 0, max: 3 });
    });

    it("keeps the longest run as the maximum", () => {
        const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-12-20"];
        expect(calculateHardStreaks(days, NOW)).toEqual({ current: 1, max: 4 });
    });

    it("joins days over a month end, a year end and a leap day", () => {
        expect(calculateHardStreaks(["2025-12-31", "2026-01-01"], new Date(2026, 0, 1))).toEqual({ current: 2, max: 2 });
        expect(calculateHardStreaks(["2028-02-28", "2028-02-29", "2028-03-01"], new Date(2028, 2, 1))).toEqual({ current: 3, max: 3 });
    });

    it("counts a day once and unsorted, and ignores text that is not a date", () => {
        expect(calculateHardStreaks(["2026-12-21", "2026-12-20", "2026-12-21", "nope"], NOW)).toEqual({ current: 2, max: 2 });
    });
});
