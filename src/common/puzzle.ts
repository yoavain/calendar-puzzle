import type { Mode } from "./modes/types";
import type { PuzzleDate } from "./types";

/** One puzzle of one mode. */
export type Puzzle = { mode: Mode } & PuzzleDate;

/**
 * The text that names a puzzle: MM-DD for the normal mode.
 * It is the solution cache key, the path segment and the seed of the hint order. Do not change the format.
 */
export const puzzleKey = ({ month, day }: Puzzle): string =>
    `${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
