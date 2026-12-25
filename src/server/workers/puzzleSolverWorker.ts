import { parentPort } from "node:worker_threads";
import pino from "pino";
import type { Piece } from "../../common/types.js";
import type { Mode } from "../../common/modes/types.js";
import type { Puzzle } from "../../common/puzzle.js";
import { EASY_MODE } from "../../common/modes/easy.js";
import { HARD_MODE } from "../../common/modes/hard.js";
import { findSolution } from "../../common/puzzleSolver.js";
import { findFirstSolution } from "../../common/solver/firstSolution.js";
import { initializeBoard, initializePieces } from "../../common/initialize.js";

const logger = pino();

// The request is a puzzle, with its mode
type SolverRequest = Puzzle;

interface SolverResponse {
    success: boolean;
    pieces?: Piece[];
    error?: string;
}

// The normal mode keeps `dlx`, so the hint sequence of every date stays the same.
// The other modes stop at the first solution, because `dlx` lists them all. In the hard mode that takes seconds.
const SOLVERS: { [M in Mode]: (puzzle: Extract<Puzzle, { mode: M }>) => Piece[] | null } = {
    easy: puzzle => findFirstSolution(EASY_MODE, puzzle),
    normal: ({ month, day }) => {
        const puzzleDate = { month, day };
        return findSolution(initializeBoard(puzzleDate), initializePieces(), puzzleDate, logger)?.pieces ?? null;
    },
    hard: puzzle => findFirstSolution(HARD_MODE, puzzle)
};

const solve = (puzzle: Puzzle): Piece[] | null => (SOLVERS[puzzle.mode] as (puzzle: Puzzle) => Piece[] | null)(puzzle);

// Handle messages from the main thread
if (parentPort) {
    parentPort.on("message", (puzzle: SolverRequest) => {
        try {
            const pieces = solve(puzzle);

            if (pieces) {
                parentPort!.postMessage({
                    success: true,
                    pieces
                } as SolverResponse);
            }
            else {
                parentPort!.postMessage({
                    success: false,
                    error: "No solution found for the given date"
                } as SolverResponse);
            }
        }
        catch (error) {
            // Log error details but return generic message
            logger.error(error, "Solver worker error");
            parentPort!.postMessage({
                success: false,
                error: "Failed to solve puzzle"
            } as SolverResponse);
        }
    });
}
