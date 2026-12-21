/**
 * @jest-environment jsdom
 */
import { renderHook, waitFor } from "@testing-library/react";
import { useServerSync } from "../../src/client/layouts/common/useServerSync";
import { recordCompletion, recordStart } from "../../src/client/service/puzzleService";
import { addPendingSave, flushPendingSaves, hasPendingSave } from "../../src/client/service/pendingSaves";
import { initializeGame } from "../../src/common/initialize";
import type { GameState } from "../../src/common/types";
import solution0101 from "../common/resources/01-01.json";

jest.mock("../../src/client/service/puzzleService", () => ({
    recordStart: jest.fn(),
    recordCompletion: jest.fn()
}));

const mockRecordCompletion = recordCompletion as jest.Mock;
const JAN_1 = { mode: "normal", month: 0, day: 1 } as const;

const solvedState = (overrides: Partial<GameState> = {}): GameState => ({
    ...initializeGame(new Date(2024, 0, 1)),
    pieces: solution0101.pieces as GameState["pieces"],
    isSolved: true,
    solutionRevealed: false,
    ...overrides
});

const render = (gameState: GameState, { savingPaused = false } = {}) => {
    const props = {
        user: { id: "u1", isAdmin: false },
        userLoading: false,
        gameState,
        playedDates: [JAN_1],
        completedDates: [],
        addPlayedDate: jest.fn(),
        addCompletedDate: jest.fn(),
        addStreakDay: jest.fn(),
        onTokenGranted: jest.fn(),
        savingPaused,
        onSolveDeferred: jest.fn(),
        onSolveWithoutToken: jest.fn(),
        onSignInNeeded: jest.fn()
    };
    renderHook(() => useServerSync(props));
    return props;
};

const isPending = () => hasPendingSave("u1", "complete", JAN_1);

describe("useServerSync", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();
        (recordStart as jest.Mock).mockResolvedValue("saved");
    });

    it("reports a granted token once, after the server confirms", async () => {
        mockRecordCompletion.mockResolvedValue({ outcome: "saved", tokenGranted: true });
        const props = render(solvedState());

        await waitFor(() => expect(props.addCompletedDate).toHaveBeenCalledWith(JAN_1));
        expect(props.onTokenGranted).toHaveBeenCalledTimes(1);
        expect(props.onSolveDeferred).not.toHaveBeenCalled();
        expect(isPending()).toBe(false);
    });

    it("records the date but grants nothing when the server says the date was already solved", async () => {
        mockRecordCompletion.mockResolvedValue({ outcome: "saved", tokenGranted: false });
        const props = render(solvedState());

        await waitFor(() => expect(props.addCompletedDate).toHaveBeenCalled());
        expect(props.onTokenGranted).not.toHaveBeenCalled();
        expect(props.onSolveWithoutToken).toHaveBeenCalledTimes(1);
    });

    it("asks for a sign-in, and keeps the solve, when the login has expired", async () => {
        mockRecordCompletion.mockResolvedValue({ outcome: "signed-out", tokenGranted: false });
        const props = render(solvedState());

        await waitFor(() => expect(props.onSignInNeeded).toHaveBeenCalledTimes(1));
        expect(props.onSolveDeferred).not.toHaveBeenCalled();
        expect(isPending()).toBe(true);
    });

    it("sends a date that is solved again, although an earlier save is pending", async () => {
        addPendingSave({ userId: "u1", date: JAN_1, kind: "complete", pieces: [] });
        mockRecordCompletion.mockResolvedValue({ outcome: "failed", tokenGranted: false });
        const onSolveDeferred = jest.fn();
        const base = {
            user: { id: "u1", isAdmin: false },
            userLoading: false,
            playedDates: [JAN_1],
            completedDates: [],
            addPlayedDate: jest.fn(),
            addCompletedDate: jest.fn(),
            addStreakDay: jest.fn(),
            onTokenGranted: jest.fn(),
            savingPaused: false,
            onSolveDeferred,
            onSolveWithoutToken: jest.fn(),
            onSignInNeeded: jest.fn()
        };
        const { rerender } = renderHook((gameState: GameState) => useServerSync({ ...base, gameState }), {
            initialProps: solvedState({ isSolved: false })
        });

        rerender(solvedState());

        await waitFor(() => expect(onSolveDeferred).toHaveBeenCalledTimes(1));
        expect(mockRecordCompletion).toHaveBeenCalledWith(JAN_1, solution0101.pieces, "u1", undefined);
    });

    describe("the hard mode", () => {
        const SAT_DEC_5 = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;

        const solvedHard = (overrides: Partial<GameState> = {}): GameState => ({
            ...solvedState(),
            currentDate: SAT_DEC_5,
            ...overrides
        });

        const renderHard = (gameState: GameState, completedDates: typeof SAT_DEC_5[] = []) => {
            const props = {
                user: { id: "u1", isAdmin: false },
                userLoading: false,
                playedDates: [SAT_DEC_5],
                completedDates,
                addPlayedDate: jest.fn(),
                addCompletedDate: jest.fn(),
                addStreakDay: jest.fn(),
                onTokenGranted: jest.fn(),
                savingPaused: false,
                onSolveDeferred: jest.fn(),
                onSolveWithoutToken: jest.fn(),
                onSignInNeeded: jest.fn()
            };
            return { props, ...renderHook((state: GameState) => useServerSync({ ...props, gameState: state }), { initialProps: gameState }) };
        };

        beforeEach(() => {
            jest.useFakeTimers({ now: new Date(2026, 11, 5, 23, 59), doNotFake: ["setTimeout", "setInterval", "clearTimeout", "clearInterval", "setImmediate", "queueMicrotask", "nextTick"] });
            mockRecordCompletion.mockResolvedValue({ outcome: "saved", tokenGranted: false });
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it("sends the device date with the solve", async () => {
            const { props, rerender } = renderHard(solvedHard({ isSolved: false }));

            rerender(solvedHard());

            await waitFor(() => expect(props.addCompletedDate).toHaveBeenCalledWith(SAT_DEC_5));
            expect(mockRecordCompletion).toHaveBeenCalledWith(SAT_DEC_5, solution0101.pieces, "u1", "2026-12-05");
        });

        it("adds the day of the solve to the streak when the server counted it", async () => {
            mockRecordCompletion.mockResolvedValue({ outcome: "saved", tokenGranted: false, streakDayAdded: true });
            const { props, rerender } = renderHard(solvedHard({ isSolved: false }));

            rerender(solvedHard());

            await waitFor(() => expect(props.addStreakDay).toHaveBeenCalledWith("2026-12-05"));
        });

        it("adds no streak day when the server did not count the day", async () => {
            const { props, rerender } = renderHard(solvedHard({ isSolved: false }));

            rerender(solvedHard());

            await waitFor(() => expect(props.addCompletedDate).toHaveBeenCalled());
            expect(props.addStreakDay).not.toHaveBeenCalled();
        });

        it("keeps the day of the solve when the save is sent after midnight", async () => {
            mockRecordCompletion.mockResolvedValueOnce({ outcome: "failed", tokenGranted: false });
            const { rerender } = renderHard(solvedHard({ isSolved: false }));
            rerender(solvedHard());
            await waitFor(() => expect(mockRecordCompletion).toHaveBeenCalledTimes(1));

            jest.setSystemTime(new Date(2026, 11, 6, 0, 5));
            await flushPendingSaves("u1");

            expect(mockRecordCompletion).toHaveBeenLastCalledWith(SAT_DEC_5, solution0101.pieces, "u1", "2026-12-05");
        });

        it("sends a solve of a puzzle that was solved before, because it may add a streak day", async () => {
            const { props, rerender } = renderHard(solvedHard({ isSolved: false }), [SAT_DEC_5]);

            rerender(solvedHard());

            await waitFor(() => expect(mockRecordCompletion).toHaveBeenCalledTimes(1));
            await waitFor(() => expect(props.onSolveWithoutToken).toHaveBeenCalledTimes(1));
        });

        it("does not send a restored board of a puzzle that was solved before", () => {
            renderHard(solvedHard(), [SAT_DEC_5]);

            expect(mockRecordCompletion).not.toHaveBeenCalled();
        });

        it("does not send the solve date in the normal mode, and does not send a replay", async () => {
            const { rerender } = renderHook((state: GameState) => useServerSync({
                user: { id: "u1", isAdmin: false },
                userLoading: false,
                gameState: state,
                playedDates: [JAN_1],
                completedDates: [JAN_1],
                addPlayedDate: jest.fn(),
                addCompletedDate: jest.fn(),
                addStreakDay: jest.fn(),
                onTokenGranted: jest.fn(),
                savingPaused: false,
                onSolveDeferred: jest.fn(),
                onSolveWithoutToken: jest.fn(),
                onSignInNeeded: jest.fn()
            }), { initialProps: solvedState({ isSolved: false }) });

            rerender(solvedState());
            await Promise.resolve();

            expect(mockRecordCompletion).not.toHaveBeenCalled();
        });
    });

    it("does not report a revealed solution", () => {
        const props = render(solvedState({ solutionRevealed: true }));

        expect(mockRecordCompletion).not.toHaveBeenCalled();
        expect(props.onTokenGranted).not.toHaveBeenCalled();
        expect(isPending()).toBe(false);
    });

    it("keeps a solve that fails, and says so", async () => {
        mockRecordCompletion.mockResolvedValue({ outcome: "failed", tokenGranted: false });
        const props = render(solvedState());

        await waitFor(() => expect(props.onSolveDeferred).toHaveBeenCalledTimes(1));
        expect(props.addCompletedDate).not.toHaveBeenCalled();
        expect(isPending()).toBe(true);
    });

    it("stores a solve without sending it while saving is paused", () => {
        const props = render(solvedState(), { savingPaused: true });

        expect(mockRecordCompletion).not.toHaveBeenCalled();
        expect(props.onSolveDeferred).toHaveBeenCalledTimes(1);
        expect(isPending()).toBe(true);
    });

    it("leaves an already pending solve to the flush", () => {
        addPendingSave({ userId: "u1", date: JAN_1, kind: "complete", pieces: [] });
        const props = render(solvedState());

        expect(mockRecordCompletion).not.toHaveBeenCalled();
        expect(props.onSolveDeferred).not.toHaveBeenCalled();
    });
});
