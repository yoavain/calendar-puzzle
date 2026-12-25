import { puzzleKey } from "./puzzle.js";
import type { EasyPuzzle, HardPuzzle } from "./puzzle.js";
import type { PuzzleDate } from "./types.js";

/**
 * Authentication paths
 */
export const AUTH_GOOGLE = "/auth/google";
export const AUTH_GOOGLE_CALLBACK = "/auth/google/callback";
export const AUTH_LOGOUT = "/auth/logout";
export const API_AUTH_ME = "/api/auth/me";
export const API_AUTH_PUBLIC_KEY = "/api/auth/public-key";
export const API_AUTH_CSRF_TOKEN = "/api/auth/csrf-token";

/** Request header: the user that a stored save belongs to */
export const EXPECTED_USER_HEADER = "x-expected-user";

/** Codes in the `error` query parameter after a sign-in that did not complete */
export const SIGN_IN_ERROR = {
    /** The player did not complete it, for example with Cancel at Google */
    failed: "auth_failed",
    /** The server could not complete it */
    unavailable: "auth_unavailable"
} as const;

/**
 * Hall of Fame paths
 */
export const API_HALL_OF_FAME = "/api/hall-of-fame";
export const API_ADMIN_SOLUTION = "/api/admin/solution/:date";

/**
 * Hint paths
 */
export const API_HINT = "/api/hint";
export const API_HINT_STATE = "/api/hint/:date/state";

/**
 * Stats paths
 */
export const API_STATS_START = "/api/stats/start";
export const API_STATS_COMPLETE = "/api/stats/complete";

/**
 * Hard mode paths. They mirror the normal paths, so a server without hard mode answers 404.
 * A puzzle path segment is MM-DD-W, where W is the weekday (0 is Sunday).
 */
export const API_HARD_HALL_OF_FAME = "/api/hard/hall-of-fame";
export const API_HARD_ADMIN_SOLUTION = "/api/hard/admin/solution/:puzzle";
export const API_HARD_HINT = "/api/hard/hint";
export const API_HARD_HINT_STATE = "/api/hard/hint/:puzzle/state";
export const API_HARD_STATS_START = "/api/hard/stats/start";
export const API_HARD_STATS_COMPLETE = "/api/hard/stats/complete";

/**
 * Easy mode paths. They mirror the hard paths. A puzzle path segment is DD, the day.
 */
export const API_EASY_HALL_OF_FAME = "/api/easy/hall-of-fame";
export const API_EASY_ADMIN_SOLUTION = "/api/easy/admin/solution/:puzzle";
export const API_EASY_HINT = "/api/easy/hint";
export const API_EASY_HINT_STATE = "/api/easy/hint/:puzzle/state";
export const API_EASY_STATS_START = "/api/easy/stats/start";
export const API_EASY_STATS_COMPLETE = "/api/easy/stats/complete";

/**
 * User settings path
 */
export const API_USER_SETTINGS = "/api/user/settings";

/**
 * Issue & Logging paths
 */
export const API_ISSUE = "/api/issue";
export const API_LOG = "/api/log";

/**
 * Health path
 */
export const API_HEALTH = "/api/health";

/**
 * Helper to build the admin solution path for a specific date
 */
export const getAdminSolutionPath = (date: PuzzleDate): string => {
    return API_ADMIN_SOLUTION.replace(":date", puzzleKey({ ...date, mode: "normal" }));
};

/**
 * Helper to build the hint state path for a specific date
 */
export const getHintStatePath = (date: PuzzleDate): string => {
    return API_HINT_STATE.replace(":date", puzzleKey({ ...date, mode: "normal" }));
};

/**
 * Helper to build the easy mode hint state path for a puzzle
 */
export const getEasyHintStatePath = (puzzle: EasyPuzzle): string => {
    return API_EASY_HINT_STATE.replace(":puzzle", puzzleKey(puzzle));
};

/**
 * Helper to build the easy mode admin solution path for a puzzle
 */
export const getEasyAdminSolutionPath = (puzzle: EasyPuzzle): string => {
    return API_EASY_ADMIN_SOLUTION.replace(":puzzle", puzzleKey(puzzle));
};

/**
 * Helper to build the hard mode hint state path for a puzzle
 */
export const getHardHintStatePath = (puzzle: HardPuzzle): string => {
    return API_HARD_HINT_STATE.replace(":puzzle", puzzleKey(puzzle));
};

/**
 * Helper to build the hard mode admin solution path for a puzzle
 */
export const getHardAdminSolutionPath = (puzzle: HardPuzzle): string => {
    return API_HARD_ADMIN_SOLUTION.replace(":puzzle", puzzleKey(puzzle));
};
