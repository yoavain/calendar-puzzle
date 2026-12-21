import { test, expect } from "@playwright/test";
import { GamePage, type LayoutKind } from "./fixtures/gamePage";
import { SOLVE_COPY } from "../../src/client/copy/solveCopy";
import { solveByHand } from "./helpers/solveHelpers";
import { layoutFromProject, mockDate, mockApiRoutes, clearStorage } from "./helpers/testUtils";
import { initializeBoard, initializePieces } from "../../src/common/initialize";
import { findSolution } from "../../src/common/puzzleSolver";
import { MODES } from "../../src/common/modes";
import type { PuzzleDate } from "../../src/common/types";

// ─── Tests ───────────────────────────────────────────────────

test.describe("Solve puzzle via UI", () => {
    let game: GamePage;
    let layout: LayoutKind;

    test.beforeEach(async ({ page }, testInfo) => {
        layout = layoutFromProject(testInfo.project.name);
        await mockApiRoutes(page, {
            authMe: {
                user: { id: "e2e-solver", isAdmin: false, name: "Solver" },
                completedDates: [],
                playedDates: [],
                settings: { tokenIntroSeen: true }
            }
        });
        await clearStorage(page);
    });

    test("solve Jan 1 puzzle end-to-end", async ({ page }) => {
        test.setTimeout(180_000); // 8 sequential piece operations can take a while

        // 1. Pick a date and run the solver in Node.js
        const puzzleDate: PuzzleDate = { month: 0, day: 1 };
        const board = initializeBoard(puzzleDate);
        const pieces = initializePieces();
        const solution = findSolution(board, pieces, puzzleDate);
        expect(solution, "Solver should find a solution for Jan 1").toBeTruthy();
        expect(solution!.isSolved).toBe(true);

        // 2. Navigate to the game
        await mockDate(page, new Date(2024, puzzleDate.month, puzzleDate.day));
        game = new GamePage(page, layout);
        await game.goto();

        // 3. For each piece, apply transforms and drag to solved position
        const placedPieceIds = await solveByHand(page, game, layout, solution!.pieces, MODES.normal.pieceIds);

        // 4. Assert puzzle is solved (progress bar reaches 100%)
        await expect(page.getByRole("progressbar", { name: "Puzzle completion progress" }))
            .toHaveAttribute("aria-valuenow", "100", { timeout: 10_000 });

        // 5. The progress bar lists the pieces in the order they were placed
        const segmentIds = await page.locator("[data-segment-piece-id]")
            .evaluateAll(els => els.map(el => Number(el.getAttribute("data-segment-piece-id"))));
        expect(segmentIds).toEqual(placedPieceIds);

        // 6. The solve opens one dialog that names the date and offers the next one.
        // Jan 1 is today here, and solving today must not also read as "already solved".
        await expect(page.getByRole("heading", { name: "Jan 1 solved" }).first()).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(SOLVE_COPY.solvedTodayNotice)).toHaveCount(0);

        await page.getByRole("button", { name: "Play Dec 31" }).first().click();
        await expect(page).toHaveTitle("Calendar Puzzle - 31/12");
    });

});
