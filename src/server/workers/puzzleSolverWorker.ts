import { parentPort } from "node:worker_threads";
import pino from "pino";
import type { Piece } from "../../common/types.js";
import type { Mode } from "../../common/modes/types.js";
import type { Puzzle } from "../../common/puzzle.js";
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
// The hard mode stops at the first solution, because `dlx` lists them all and takes seconds.
const SOLVERS: Record<Mode, (puzzle: Puzzle) => Piece[] | null> = {
    normal: ({ month, day }) => {
        const puzzleDate = { month, day };
        return findSolution(initializeBoard(puzzleDate), initializePieces(), puzzleDate, logger)?.pieces ?? null;
    },
    hard: puzzle => findFirstSolution(HARD_MODE, puzzle)
};

// Handle messages from the main thread
if (parentPort) {
    parentPort.on("message", (puzzle: SolverRequest) => {
        try {
            const pieces = SOLVERS[puzzle.mode](puzzle);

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
