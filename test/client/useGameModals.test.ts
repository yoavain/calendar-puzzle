/**
 * @jest-environment jsdom
 */
import { act, renderHook } from "@testing-library/react";
import { useGameModals } from "../../src/client/layouts/common/useGameModals";
import type { UserSettings } from "../../src/common/restTypes";
import { DAYS_IN_MONTH } from "../../src/common/consts";
import type { Puzzle } from "../../src/common/puzzle";
import { forgetHardIntroFlagAtLoad, HARD_INTRO_KEY } from "../../src/client/hooks/hardIntroFlag";

// The announcement of the hard mode has its own tests. Here it stays out of the way.
beforeEach(() => {
    forgetHardIntroFlagAtLoad();
    localStorage.setItem(HARD_INTRO_KEY, "seen");
});

const user = { id: "u1", isAdmin: false };

const NO_DATES: Puzzle[] = [];

const renderModals = (settings: UserSettings, options: { completedDates?: Puzzle[]; savingPaused?: boolean; sentSolves?: Puzzle[]; isSavingNoticeOpen?: boolean; checkedToday?: Set<string> } = {}) => {
    const onTokenIntroSeen = jest.fn();
    const completedDates = options.completedDates ?? [];
    const checkedToday = options.checkedToday ?? new Set<string>();
    const hook = renderHook(() => useGameModals({
        user,
        userLoading: false,
        completedDates,
        currentDate: { mode: "normal", month: 5, day: 10 },
        settings,
        onTokenIntroSeen,
        onHardIntroSeen: jest.fn(),
        savingPaused: options.savingPaused ?? false,
        sentSolves: options.sentSolves ?? NO_DATES,
        isSavingNoticeOpen: options.isSavingNoticeOpen ?? false,
        checkedToday
    }));
    return { ...hook, onTokenIntroSeen };
};

describe("useGameModals token intro", () => {
    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 5, 10, 12) });
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("opens once for a user who has not seen it", () => {
        const { result } = renderModals({});
        expect(result.current.modals.tokenIntro.isOpen).toBe(true);
    });

    it("stays closed once seen", () => {
        const { result } = renderModals({ tokenIntroSeen: true });
        expect(result.current.modals.tokenIntro.isOpen).toBe(false);
    });

    it("marks the view as the first one until the intro was seen", () => {
        expect(renderModals({}).result.current.modals.tokenIntro.isFirstView).toBe(true);
        expect(renderModals({ tokenIntroSeen: true }).result.current.modals.tokenIntro.isFirstView).toBe(false);
    });

    it("waits while another dialog is open, then shows", () => {
        const { result } = renderModals({});
        act(() => result.current.modals.stats.open());
        expect(result.current.modals.tokenIntro.isOpen).toBe(false);

        act(() => result.current.modals.stats.close());
        expect(result.current.modals.tokenIntro.isOpen).toBe(true);
    });

    it("says that today is solved once, also when the layout restarts after a mode switch", () => {
        const checkedToday = new Set<string>();
        const options = { completedDates: [{ mode: "normal" as const, month: 5, day: 10 }], checkedToday };

        const first = renderModals({ tokenIntroSeen: true }, options);
        expect(first.result.current.modals.solvedNotice.isOpen).toBe(true);
        first.unmount();

        expect(renderModals({ tokenIntroSeen: true }, options).result.current.modals.solvedNotice.isOpen).toBe(false);
    });

    it("shows before the solved-today notice, which waits for it to close", () => {
        // Today (Jun 10) is solved, so the notice is requested on load
        const { result } = renderModals({}, { completedDates: [{ mode: "normal", month: 5, day: 10 }] });
        expect(result.current.modals.tokenIntro.isOpen).toBe(true);
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);

        act(() => result.current.modals.tokenIntro.close());
        expect(result.current.modals.solvedNotice.isOpen).toBe(true);
    });

    it("closing marks it seen, once", () => {
        const { result, onTokenIntroSeen } = renderModals({});
        act(() => result.current.modals.tokenIntro.close());

        expect(result.current.modals.tokenIntro.isOpen).toBe(false);
        expect(onTokenIntroSeen).toHaveBeenCalledTimes(1);
    });

    it("can be reopened from the menu after it was seen", () => {
        const { result } = renderModals({ tokenIntroSeen: true });
        act(() => result.current.modals.tokenIntro.open());
        expect(result.current.modals.tokenIntro.isOpen).toBe(true);
    });

    it("waits while saving is paused, because the settings are unknown", () => {
        const { result } = renderModals({}, { savingPaused: true });
        expect(result.current.modals.tokenIntro.isOpen).toBe(false);
    });

    it("shows no solved-today notice while saving is paused", () => {
        const { result } = renderModals({ tokenIntroSeen: true }, { savingPaused: true, completedDates: [{ mode: "normal", month: 5, day: 10 }] });
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });

    it("holds the solved-today notice while a saving notice is open", () => {
        const { result } = renderModals({ tokenIntroSeen: true }, { completedDates: [{ mode: "normal", month: 5, day: 10 }], isSavingNoticeOpen: true });
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });

    it("does not call a solve that was sent late 'already solved'", () => {
        const today: Puzzle = { mode: "normal", month: 5, day: 10 };
        const { result } = renderModals({ tokenIntroSeen: true }, { completedDates: [today], sentSolves: [today] });
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });
});

describe("useGameModals after a solve", () => {
    const JUN_10: Puzzle = { mode: "normal", month: 5, day: 10 };
    const JUN_9: Puzzle = { mode: "normal", month: 5, day: 9 };
    const settings = { tokenIntroSeen: true };

    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 5, 10, 12) });
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    const renderFlow = (completedDates: Puzzle[] = [], checkedToday = new Set<string>()) => renderHook(
        (props: { completedDates: Puzzle[]; currentDate: Puzzle }) => useGameModals({
            user, userLoading: false, settings, onTokenIntroSeen: jest.fn(), onHardIntroSeen: jest.fn(), savingPaused: false, sentSolves: NO_DATES, isSavingNoticeOpen: false, checkedToday, ...props
        }),
        { initialProps: { completedDates, currentDate: JUN_10 } }
    );

    it("opens stats with the solved date and the next one", () => {
        const { result } = renderFlow();
        act(() => {
            result.current.noteSolve(JUN_10);
            result.current.openStatsAfterSolve();
        });
        expect(result.current.modals.stats.isOpen).toBe(true);
        expect(result.current.modals.stats.solveResult).toEqual({ solvedDate: JUN_10, nextDate: { mode: "normal", month: 5, day: 9 } });
    });

    it("keeps the solved date when the date changes before stats opens", () => {
        const { result, rerender } = renderFlow();
        act(() => result.current.noteSolve(JUN_10));
        rerender({ completedDates: [], currentDate: JUN_9 });
        act(() => result.current.openStatsAfterSolve());
        expect(result.current.modals.stats.solveResult?.solvedDate).toEqual(JUN_10);
    });

    it("keeps the result while the dialog fades out, and clears it for a toolbar open", () => {
        const { result } = renderFlow();
        act(() => {
            result.current.noteSolve(JUN_10);
            result.current.openStatsAfterSolve();
        });
        act(() => result.current.modals.stats.close());
        expect(result.current.modals.stats.solveResult).not.toBeNull();

        act(() => result.current.modals.stats.open());
        expect(result.current.modals.stats.solveResult).toBeNull();
    });

    it("doesn't offer another dialog when stats closes", () => {
        const { result } = renderFlow();
        act(() => {
            result.current.noteSolve(JUN_10);
            result.current.openStatsAfterSolve();
        });
        act(() => result.current.modals.stats.close());
        expect(result.current.modals.stats.isOpen).toBe(false);
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
        expect(result.current.modals.yearComplete.isOpen).toBe(false);
    });

    it("opens Year Complete when stats closes after the last date", () => {
        const allButToday = allDatesExcept(JUN_10);
        const { result } = renderFlow(allButToday);
        act(() => {
            result.current.noteSolve(JUN_10);
            result.current.openStatsAfterSolve();
        });
        expect(result.current.modals.stats.solveResult?.nextDate).toBeNull();

        act(() => result.current.modals.stats.close());
        expect(result.current.modals.yearComplete.isOpen).toBe(true);
    });

    it("doesn't say 'already solved' when today is solved during the session", () => {
        const { result, rerender } = renderFlow();
        act(() => result.current.noteSolve(JUN_10));
        rerender({ completedDates: [JUN_10], currentDate: JUN_10 });
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });

    it("shows the notice with the next date when today was solved earlier", () => {
        const { result } = renderFlow([JUN_10]);
        expect(result.current.modals.solvedNotice.isOpen).toBe(true);
        expect(result.current.modals.solvedNotice.nextDate).toEqual({ mode: "normal", month: 5, day: 9 });
        expect(result.current.modals.stats.isOpen).toBe(false);
    });

    it("opens Year Complete on load, without the notice, when every date is solved", () => {
        const { result } = renderFlow([...allDatesExcept(JUN_10), JUN_10]);
        expect(result.current.modals.yearComplete.isOpen).toBe(true);
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });

    it("hides the notice while a dialog is open, and brings it back after", () => {
        const { result } = renderFlow([JUN_10]);
        act(() => result.current.modals.help.open());
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);

        act(() => result.current.modals.help.close());
        expect(result.current.modals.solvedNotice.isOpen).toBe(true);
    });

    it("closes the notice for good when the date changes, not when the date object is copied", () => {
        const { result, rerender } = renderFlow([JUN_10]);
        rerender({ completedDates: [JUN_10], currentDate: { ...JUN_10 } });
        expect(result.current.modals.solvedNotice.isOpen).toBe(true);

        rerender({ completedDates: [JUN_10], currentDate: JUN_9 });
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);

        rerender({ completedDates: [JUN_10], currentDate: JUN_10 });
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });

    it("closes the notice when a new solve starts", () => {
        const { result } = renderFlow([JUN_10]);
        act(() => result.current.noteSolve(JUN_9));
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);
    });
});

/** Every calendar date (a leap year, as the game has 366) except the given one. */
function allDatesExcept(excluded: { month: number; day: number }) {
    const dates: Puzzle[] = [];
    for (let month = 0; month < 12; month++) {
        for (let day = 1; day <= DAYS_IN_MONTH[month]; day++) {
            if (month !== excluded.month || day !== excluded.day) {
                dates.push({ mode: "normal", month, day });
            }
        }
    }
    return dates;
}

describe("useGameModals in the hard mode", () => {
    // Mon, Dec 21 2026
    const TODAY: Puzzle = { mode: "hard", month: 11, day: 21, weekday: 1 };
    const YESTERDAY: Puzzle = { mode: "hard", month: 11, day: 20, weekday: 0 };

    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2026, 11, 21, 12) });
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    const renderHard = (completedDates: Puzzle[] = [], checkedToday = new Set<string>()) => renderHook(() => useGameModals({
        checkedToday,
        user, userLoading: false, completedDates, currentDate: TODAY, settings: { tokenIntroSeen: true },
        onTokenIntroSeen: jest.fn(), onHardIntroSeen: jest.fn(), savingPaused: false, sentSolves: NO_DATES, isSavingNoticeOpen: false
    }));

    it("offers yesterday, with its weekday, after a solve", () => {
        const { result } = renderHard();
        act(() => {
            result.current.noteSolve(TODAY);
            result.current.openStatsAfterSolve();
        });
        expect(result.current.modals.stats.solveResult).toEqual({ solvedDate: TODAY, nextDate: YESTERDAY });
    });

    it("skips the puzzles that are solved", () => {
        const { result } = renderHard([YESTERDAY]);
        act(() => {
            result.current.noteSolve(TODAY);
            result.current.openStatsAfterSolve();
        });
        expect(result.current.modals.stats.solveResult?.nextDate).toEqual({ mode: "hard", month: 11, day: 19, weekday: 6 });
    });

    it("shows the notice with the next puzzle when today was solved earlier", () => {
        const { result } = renderHard([TODAY]);
        expect(result.current.modals.solvedNotice.isOpen).toBe(true);
        expect(result.current.modals.solvedNotice.nextDate).toEqual(YESTERDAY);
    });

    it("has no year screen: stats closes plain after the last puzzle", () => {
        const all: Puzzle[] = [];
        for (let time = Date.UTC(2000, 0, 1); time < Date.UTC(2400, 0, 1); time += 24 * 60 * 60 * 1000) {
            const date = new Date(time);
            all.push({ mode: "hard", month: date.getUTCMonth(), day: date.getUTCDate(), weekday: date.getUTCDay() });
        }
        const { result } = renderHard(all);
        // Every puzzle is solved: a plain notice, and never the year screen
        expect(result.current.modals.yearComplete.isOpen).toBe(false);
        expect(result.current.modals.solvedNotice.nextDate).toBeNull();

        act(() => {
            result.current.noteSolve(TODAY);
            result.current.openStatsAfterSolve();
        });
        act(() => result.current.modals.stats.close());
        expect(result.current.modals.yearComplete.isOpen).toBe(false);
    });
});

describe("useGameModals hard mode announcement", () => {
    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 5, 10, 12) });
        forgetHardIntroFlagAtLoad();
        localStorage.setItem(HARD_INTRO_KEY, "visited");
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    const settings = { tokenIntroSeen: true };
    const renderAnnouncement = (completedDates: Puzzle[] = [], checkedToday = new Set<string>()) => renderHook(() => useGameModals({
        checkedToday,
        user, userLoading: false, completedDates, currentDate: { mode: "normal", month: 5, day: 10 }, settings,
        onTokenIntroSeen: jest.fn(), onHardIntroSeen: jest.fn(), savingPaused: false, sentSolves: NO_DATES, isSavingNoticeOpen: false
    }));

    it("opens on the second visit", () => {
        const { result } = renderAnnouncement();
        expect(result.current.modals.hardIntro.isOpen).toBe(true);
    });

    it("waits while another dialog is open, then shows", () => {
        const { result } = renderAnnouncement();
        act(() => result.current.modals.help.open());
        expect(result.current.modals.hardIntro.isOpen).toBe(false);

        act(() => result.current.modals.help.close());
        expect(result.current.modals.hardIntro.isOpen).toBe(true);
    });

    it("waits for the saving notice", () => {
        const { result } = renderHook(() => useGameModals({
            user, userLoading: false, completedDates: [], currentDate: { mode: "normal", month: 5, day: 10 }, settings,
            onTokenIntroSeen: jest.fn(), onHardIntroSeen: jest.fn(), savingPaused: false, sentSolves: NO_DATES, isSavingNoticeOpen: true,
            checkedToday: new Set<string>()
        }));
        expect(result.current.modals.hardIntro.isOpen).toBe(false);
    });

    it("goes before the solved notice, which then opens after the announcement closes", () => {
        const { result } = renderAnnouncement([{ mode: "normal", month: 5, day: 10 }]);
        expect(result.current.modals.hardIntro.isOpen).toBe(true);
        expect(result.current.modals.solvedNotice.isOpen).toBe(false);

        act(() => result.current.modals.hardIntro.close());

        expect(result.current.modals.hardIntro.isOpen).toBe(false);
        expect(result.current.modals.solvedNotice.isOpen).toBe(true);
    });
});
