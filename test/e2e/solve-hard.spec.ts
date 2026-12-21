import { test, expect } from "@playwright/test";
import { GamePage, type LayoutKind } from "./fixtures/gamePage";
import { solveByHand } from "./helpers/solveHelpers";
import { layoutFromProject, mockDate, mockApiRoutes, clearStorage } from "./helpers/testUtils";
import { MODES } from "../../src/common/modes";
import { findFirstSolution } from "../../src/common/solver/firstSolution";
import type { HardPuzzle } from "../../src/common/puzzle";

// Sat Dec 5 2026 is a Saturday. The hard mode opens today's puzzle, which is this one.
const PUZZLE: HardPuzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };

test.describe("Solve a hard puzzle via UI", () => {
    test.beforeEach(async ({ page }) => {
        await mockApiRoutes(page, {
            authMe: {
                user: { id: "e2e-hard-solver", isAdmin: false, name: "Hard Solver" },
                completedDates: [],
                playedDates: [],
                hard: { completed: [], played: [], streakDays: [] },
                settings: { tokenIntroSeen: true, hardIntroSeen: true }
            }
        });
        // The mode is stored in the browser. It comes after the clearing, which runs first.
        await clearStorage(page);
        await page.addInitScript(() => localStorage.setItem("calendar-puzzle-mode", "hard"));
    });

    test("solve Sat Dec 5 end-to-end", async ({ page }, testInfo) => {
        test.setTimeout(300_000); // 10 sequential piece operations on a phone take a while

        const layout: LayoutKind = layoutFromProject(testInfo.project.name);
        const solution = findFirstSolution(MODES.hard, PUZZLE);
        expect(solution, "Solver should find a solution for Sat Dec 5").toBeTruthy();

        await mockDate(page, new Date(2026, PUZZLE.month, PUZZLE.day, 12));
        const game = new GamePage(page, layout);
        await game.goto();
        await expect(page).toHaveTitle("Calendar Puzzle - 05/12 Sat");

        const placedPieceIds = await solveByHand(page, game, layout, solution!, MODES.hard.pieceIds);
        expect(placedPieceIds).toHaveLength(MODES.hard.pieceIds.length);

        await expect(page.getByRole("progressbar", { name: "Puzzle completion progress" }))
            .toHaveAttribute("aria-valuenow", "100", { timeout: 10_000 });

        const segmentIds = await page.locator("[data-segment-piece-id]")
            .evaluateAll(els => els.map(el => Number(el.getAttribute("data-segment-piece-id"))));
        expect(segmentIds).toEqual(placedPieceIds);

        await expect(page.getByRole("heading", { name: "Sat, Dec 5 solved" }).first()).toBeVisible({ timeout: 10_000 });
    });
});
