/**
 * What differs between the modes in the routes: paths, request schemas, the store and the puzzle shape.
 * The route handlers are the same for every mode. Each one is registered once for each binding.
 */
import { puzzleSolvedForDate, solvedPuzzle } from "../../common/gameLogic.js";
import { EASY_MODE } from "../../common/modes/easy.js";
import { HARD_MODE } from "../../common/modes/hard.js";
import type { Mode } from "../../common/modes/types.js";
import { parsePuzzleKey, puzzleFrom } from "../../common/puzzle.js";
import type { Puzzle, PuzzleFields } from "../../common/puzzle.js";
import {
    API_ADMIN_SOLUTION, API_EASY_ADMIN_SOLUTION, API_EASY_HALL_OF_FAME, API_EASY_HINT, API_EASY_HINT_STATE,
    API_EASY_STATS_COMPLETE, API_EASY_STATS_START, API_HALL_OF_FAME, API_HARD_ADMIN_SOLUTION, API_HARD_HALL_OF_FAME, API_HARD_HINT, API_HARD_HINT_STATE,
    API_HARD_STATS_COMPLETE, API_HARD_STATS_START, API_HINT, API_HINT_STATE, API_STATS_COMPLETE, API_STATS_START
} from "../../common/restPaths.js";
import type { Piece } from "../../common/types.js";
import { STORES } from "../db/stores/index.js";
import type { ModeStore } from "../db/stores/types.js";
import {
    dateParamSchema, easyHintRequestSchema, easyPuzzleParamSchema, easyStatsCompleteSchema, easyStatsStartSchema,
    hardHintRequestSchema, hardStatsCompleteSchema, hardStatsStartSchema, hintRequestSchema,
    puzzleParamSchema, statsCompleteSchema, statsStartSchema
} from "./schemas.js";

export interface ModeBinding {
    mode: Mode;
    paths: {
        statsStart: string;
        statsComplete: string;
        hint: string;
        hintState: string;
        adminSolution: string;
        hallOfFame: string;
    };
    schemas: {
        statsStart: object;
        statsComplete: object;
        hint: object;
        /** The path parameters of the hint state and admin solution routes */
        puzzleParam: object;
    };
    /** The name of the puzzle in those path parameters */
    paramName: "date" | "puzzle";
    store: ModeStore;
    /** The puzzle that a request body names. Null for a date that does not exist. */
    puzzleOf: (fields: PuzzleFields) => Puzzle | null;
    parseKey: (key: string) => Puzzle | null;
    /** The puzzle that the pieces solve, or null */
    solved: (pieces: Piece[]) => Puzzle | null;
}

export const NORMAL_BINDING: ModeBinding = {
    mode: "normal",
    paths: {
        statsStart: API_STATS_START,
        statsComplete: API_STATS_COMPLETE,
        hint: API_HINT,
        hintState: API_HINT_STATE,
        adminSolution: API_ADMIN_SOLUTION,
        hallOfFame: API_HALL_OF_FAME
    },
    schemas: { statsStart: statsStartSchema, statsComplete: statsCompleteSchema, hint: hintRequestSchema, puzzleParam: dateParamSchema },
    paramName: "date",
    store: STORES.normal,
    puzzleOf: fields => puzzleFrom("normal", fields),
    parseKey: key => parsePuzzleKey("normal", key),
    solved: (pieces) => {
        const date = puzzleSolvedForDate(pieces);
        return date && { mode: "normal", ...date };
    }
};

export const HARD_BINDING: ModeBinding = {
    mode: "hard",
    paths: {
        statsStart: API_HARD_STATS_START,
        statsComplete: API_HARD_STATS_COMPLETE,
        hint: API_HARD_HINT,
        hintState: API_HARD_HINT_STATE,
        adminSolution: API_HARD_ADMIN_SOLUTION,
        hallOfFame: API_HARD_HALL_OF_FAME
    },
    schemas: { statsStart: hardStatsStartSchema, statsComplete: hardStatsCompleteSchema, hint: hardHintRequestSchema, puzzleParam: puzzleParamSchema },
    paramName: "puzzle",
    store: STORES.hard,
    puzzleOf: fields => puzzleFrom("hard", fields),
    parseKey: key => parsePuzzleKey("hard", key),
    solved: pieces => solvedPuzzle(pieces, HARD_MODE)
};

const EASY_BINDING: ModeBinding = {
    mode: "easy",
    paths: {
        statsStart: API_EASY_STATS_START,
        statsComplete: API_EASY_STATS_COMPLETE,
        hint: API_EASY_HINT,
        hintState: API_EASY_HINT_STATE,
        adminSolution: API_EASY_ADMIN_SOLUTION,
        hallOfFame: API_EASY_HALL_OF_FAME
    },
    schemas: { statsStart: easyStatsStartSchema, statsComplete: easyStatsCompleteSchema, hint: easyHintRequestSchema, puzzleParam: easyPuzzleParamSchema },
    paramName: "puzzle",
    store: STORES.easy,
    puzzleOf: fields => puzzleFrom("easy", fields),
    parseKey: key => parsePuzzleKey("easy", key),
    solved: pieces => solvedPuzzle(pieces, EASY_MODE)
};

export const MODE_BINDINGS: readonly ModeBinding[] = [EASY_BINDING, NORMAL_BINDING, HARD_BINDING];
