/**
 * @jest-environment jsdom
 */
import { renderHook } from "@testing-library/react";
import { useFirstVisitGoal } from "../../src/client/layouts/common/useFirstVisitGoal";
import type { Puzzle } from "../../src/common/puzzle";

const mockUseUser = jest.fn();
jest.mock("../../src/client/context/UserContext", () => ({ useUser: () => mockUseUser() }));

const none = { completed: [] as Puzzle[], played: [] as Puzzle[] };
const hardSolve: Puzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };

describe("useFirstVisitGoal", () => {
    beforeEach(() => localStorage.clear());

    it("shows the goal to a player without history", () => {
        mockUseUser.mockReturnValue({ loading: false, progress: { normal: none, hard: none } });

        expect(renderHook(() => useFirstVisitGoal(0)).result.current.shown).toBe(true);
    });

    it("treats a player with only hard history as returning", () => {
        mockUseUser.mockReturnValue({ loading: false, progress: { normal: none, hard: { ...none, completed: [hardSolve] } } });

        expect(renderHook(() => useFirstVisitGoal(0)).result.current.shown).toBe(false);
    });
});
