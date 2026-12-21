/**
 * @jest-environment jsdom
 */
import { createElement, type ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { ModeProvider, useMode } from "../../src/client/modes/ModeContext";
import { CLIENT_MODES } from "../../src/client/modes/clientModes";
import { FLIP_IN_MS, FLIP_OUT_MS } from "../../src/client/modes/flip";

const wrapper = ({ children }: { children: ReactNode }) => createElement(ModeProvider, null, children);

describe("ModeContext", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it("starts in the normal mode", () => {
        const { result } = renderHook(() => useMode(), { wrapper });

        expect(result.current.mode).toBe("normal");
    });

    it("remembers the mode of the last visit", () => {
        localStorage.setItem("calendar-puzzle-mode", "hard");

        const { result } = renderHook(() => useMode(), { wrapper });

        expect(result.current.mode).toBe("hard");
    });

    it("reads a stored value that is not a mode as the normal mode", () => {
        localStorage.setItem("calendar-puzzle-mode", "easy");

        const { result } = renderHook(() => useMode(), { wrapper });

        expect(result.current.mode).toBe("normal");
    });

    it("stores the mode that the player chooses", () => {
        const { result } = renderHook(() => useMode(), { wrapper });

        act(() => result.current.setMode("hard"));

        expect(result.current.mode).toBe("hard");
        expect(localStorage.getItem("calendar-puzzle-mode")).toBe("hard");
    });

    it("starts on no puzzle, and keeps the puzzle that a switch carries", () => {
        const { result } = renderHook(() => useMode(), { wrapper });
        expect(result.current.startPuzzle).toBeNull();

        const puzzle = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;
        act(() => result.current.setMode("hard", puzzle));
        expect(result.current.startPuzzle).toEqual(puzzle);

        act(() => result.current.setMode("normal"));
        expect(result.current.startPuzzle).toBeNull();
    });

    it("forgets the start puzzle once the game used it", () => {
        const { result } = renderHook(() => useMode(), { wrapper });
        act(() => result.current.setMode("hard", { mode: "hard", month: 11, day: 5, weekday: 6 }));

        act(() => result.current.clearStartPuzzle());

        expect(result.current.mode).toBe("hard");
        expect(result.current.startPuzzle).toBeNull();
    });

    it("needs a provider", () => {
        jest.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useMode())).toThrow("ModeProvider");
    });
});

describe("clientModes", () => {
    // Mon, Dec 21 2026
    const NOW = new Date(2026, 11, 21);

    it("opens a date as the same date in the normal mode, and with its latest weekday in the hard mode", () => {
        expect(CLIENT_MODES.normal.puzzleOnDate({ month: 11, day: 5 }, NOW)).toEqual({ mode: "normal", month: 11, day: 5 });
        expect(CLIENT_MODES.hard.puzzleOnDate({ month: 11, day: 5 }, NOW)).toEqual({ mode: "hard", month: 11, day: 5, weekday: 6 });
    });

    it("keeps only the month and day when a puzzle of the other mode is the date", () => {
        const hard = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;
        const normal = { mode: "normal", month: 11, day: 5 } as const;

        expect(CLIENT_MODES.normal.puzzleOnDate(hard, NOW)).toEqual(normal);
        expect(CLIENT_MODES.hard.puzzleOnDate(normal, NOW)).toEqual(hard);
        expect(CLIENT_MODES.hard.puzzleOnDate(hard, NOW)).toEqual(hard);
    });

    it("finds the next puzzle by the rule of each mode", () => {
        const normal = CLIENT_MODES.normal.nextUnsolved([], { mode: "normal", month: 11, day: 21 }, NOW);
        const hard = CLIENT_MODES.hard.nextUnsolved([], { mode: "hard", month: 11, day: 21, weekday: 1 }, NOW);

        expect(normal).toEqual({ mode: "normal", month: 11, day: 20 });
        expect(hard).toEqual({ mode: "hard", month: 11, day: 20, weekday: 0 });
    });

    it("reads the hard streak from real days, and the normal streak from the solved dates", () => {
        const days = ["2026-12-20", "2026-12-21"];
        expect(CLIENT_MODES.hard.streaks([], days, NOW)).toEqual({ current: 2, max: 2 });
        expect(CLIENT_MODES.normal.streaks([], days, NOW)).toEqual({ current: 0, max: 0 });
    });

    it("has year screens, and offers the hard puzzle, in the normal mode only", () => {
        expect(CLIENT_MODES.normal).toMatchObject({ hasYearScreens: true, offersMode: "hard", hasWeekdays: false });
        expect(CLIENT_MODES.hard).toMatchObject({ hasYearScreens: false, offersMode: null, hasWeekdays: true });
    });

    it("keeps the storage keys that stored boards and saves already use for the normal mode", () => {
        expect(CLIENT_MODES.normal.sessionKey).toBe("calendar-puzzle-session");
        expect(CLIENT_MODES.normal.pendingSavesKey).toBe("calendar-puzzle-pending-saves");
    });

    it("gives each mode its own keys", () => {
        expect(CLIENT_MODES.hard.sessionKey).not.toBe(CLIENT_MODES.normal.sessionKey);
        expect(CLIENT_MODES.hard.pendingSavesKey).not.toBe(CLIENT_MODES.normal.pendingSavesKey);
    });
});

describe("ModeContext flip", () => {
    const original = window.matchMedia;

    const mockMotion = (reduced: boolean) => {
        window.matchMedia = ((query: string) => ({ matches: reduced && query.includes("reduce"), media: query })) as unknown as typeof window.matchMedia;
    };

    beforeEach(() => {
        localStorage.clear();
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        window.matchMedia = original;
    });

    it("turns the old board away, changes the mode in the middle, then turns the new board in", () => {
        mockMotion(false);
        const { result } = renderHook(() => useMode(), { wrapper });

        act(() => result.current.setMode("hard"));
        expect(result.current.flip).toBe("out");
        expect(result.current.mode).toBe("normal");
        expect(document.documentElement.getAttribute("data-mode-flip")).toBe("out");

        act(() => {
            jest.advanceTimersByTime(FLIP_OUT_MS); 
        });
        expect(result.current.flip).toBe("in");
        expect(result.current.mode).toBe("hard");
        expect(localStorage.getItem("calendar-puzzle-mode")).toBe("hard");
        expect(document.documentElement.getAttribute("data-mode-flip")).toBe("in");

        act(() => {
            jest.advanceTimersByTime(FLIP_IN_MS); 
        });
        expect(result.current.flip).toBe("idle");
        expect(document.documentElement.hasAttribute("data-mode-flip")).toBe(false);
    });

    it("carries the start puzzle through the flip", () => {
        mockMotion(false);
        const { result } = renderHook(() => useMode(), { wrapper });
        const puzzle = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;

        act(() => result.current.setMode("hard", puzzle));
        act(() => {
            jest.advanceTimersByTime(FLIP_OUT_MS); 
        });

        expect(result.current.startPuzzle).toEqual(puzzle);
    });

    it("switches at once when the player asked for less motion", () => {
        mockMotion(true);
        const { result } = renderHook(() => useMode(), { wrapper });

        act(() => result.current.setMode("hard"));

        expect(result.current.mode).toBe("hard");
        expect(result.current.flip).toBe("idle");
    });

    it("switches at once to the mode that is already chosen", () => {
        mockMotion(false);
        const { result } = renderHook(() => useMode(), { wrapper });
        const puzzle = { mode: "normal", month: 2, day: 3 } as const;

        act(() => result.current.setMode("normal", puzzle));

        expect(result.current.flip).toBe("idle");
        expect(result.current.startPuzzle).toEqual(puzzle);
    });

    it("ignores a switch while the board turns", () => {
        mockMotion(false);
        const { result } = renderHook(() => useMode(), { wrapper });

        act(() => result.current.setMode("hard"));
        act(() => result.current.setMode("normal"));
        act(() => {
            jest.advanceTimersByTime(FLIP_OUT_MS + FLIP_IN_MS); 
        });

        expect(result.current.mode).toBe("hard");
    });
});
