import { Worker } from "node:worker_threads";
import path from "node:path";
import fs from "node:fs/promises";
import type { FastifyBaseLogger } from "fastify";
import type { Piece } from "../../common/types.js";
import { STORES } from "../db/stores/index.js";
import { config } from "../config.js";
import { hashString } from "../utils/dateUtils.js";
import { modeOf } from "../../common/modes/index.js";
import { puzzleKey } from "../../common/puzzle.js";
import type { Puzzle } from "../../common/puzzle.js";

// Worker message format: the puzzle, with its mode
type SolverRequest = Puzzle;

interface SolverResponse {
    success: boolean;
    pieces?: Piece[];
    error?: string;
}

/**
 * Get the worker path - handles both development and production environments
 */
const getWorkerPath = async (): Promise<string> => {
    // Use config.paths.root as the base - this is the project root
    const projectRoot = config.paths.root;
    
    // Try production path first (built .js file)
    const prodPath = path.join(projectRoot, "dist", "server", "workers", "puzzleSolverWorker.js");
    try {
        await fs.access(prodPath);
        return prodPath;
    }
    catch {
        // Fall back to development path (.ts file with tsx)
        return path.join(projectRoot, "src", "server", "workers", "puzzleSolverWorker.ts");
    }
};

/**
 * Solve the puzzle using a worker thread (internal implementation)
 */
const solveWithWorker = async (puzzle: Puzzle): Promise<Piece[]> => {
    const workerPath = await getWorkerPath();
    return new Promise((resolve, reject) => {
        // For .ts files, we need to use tsx's ESM loader
        const workerOptions = workerPath.endsWith(".ts")
            ? { execArgv: ["--import", "tsx/esm"] }
            : {};

        const worker = new Worker(workerPath, workerOptions);
        let settled = false;

        worker.on("message", (response: SolverResponse) => {
            settled = true;
            worker.terminate().catch(() => {});
            if (response.success && response.pieces) {
                resolve(response.pieces);
            }
            else {
                reject(new Error(response.error || "Failed to solve puzzle"));
            }
        });

        worker.on("error", (error) => {
            settled = true;
            worker.terminate().catch(() => {});
            reject(error);
        });

        worker.on("exit", (code) => {
            if (!settled && code !== 0) {
                settled = true;
                reject(new Error(`Worker stopped with exit code ${code}`));
            }
        });

        const request: SolverRequest = puzzle;
        worker.postMessage(request);
    });
};

/**
 * Solve a puzzle, using the cache of its mode when available.
 * @returns Promise resolving to the solution pieces
 */
export const solvePuzzle = async (puzzle: Puzzle, log: FastifyBaseLogger): Promise<Piece[]> => {
    const dateKey = puzzleKey(puzzle);
    const store = STORES[puzzle.mode];
    log.info({ dateKey }, "[SolverService] Solving puzzle");
    
    // Check cache first
    const cached = await store.getSolution(puzzle, log);
    if (cached) {
        log.info({ dateKey }, "[SolverService] Returning cached solution");
        return cached;
    }
    
    // Solve with worker and cache the result
    log.info({ dateKey }, "[SolverService] Computing solution");
    const pieces = await solveWithWorker(puzzle);
    await store.saveSolution(puzzle, pieces, log);
    log.info({ dateKey }, "[SolverService] Solution computed and cached");
    return pieces;
};

/**
 * Get hints 1..count for a puzzle. The sequence is fixed per puzzle: it starts at
 * the piece the single-hint version always returned and steps through the solution,
 * so every player gets the same hints in the same order.
 */
export const getHintPieces = async (puzzle: Puzzle, count: number, log: FastifyBaseLogger): Promise<Piece[]> => {
    if (count === 0) {
        return [];
    }

    const pieces = await solvePuzzle(puzzle, log);
    const placedPieces = pieces.filter(p => p.position !== null);

    if (placedPieces.length === 0) {
        throw new Error("No placed pieces found in solution");
    }

    const start = hashString(puzzleKey(puzzle)) % modeOf(puzzle).pieceIds.length;
    return Array.from({ length: count }, (_, k) => placedPieces[(start + k) % placedPieces.length]);
};
