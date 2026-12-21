/**
 * What the client needs of a mode beyond its board: storage keys, paths and which screens it has.
 * Shared code reads this table and never tests for a mode by name.
 */
import type { Mode } from "../../common/modes/types";
import { calculateHardStreaks, findLastUnsolvedHardPuzzle, hardPuzzleOf } from "../../common/progress/hard";
import type { HardPuzzle, Puzzle } from "../../common/puzzle";
import { calculateStreaks, findLastUnsolvedDate } from "../../common/streakUtils";
import type { PuzzleDate } from "../../common/types";
import {
    API_HALL_OF_FAME,
    API_HARD_HALL_OF_FAME,
    API_HARD_HINT,
    API_HARD_STATS_COMPLETE,
    API_HARD_STATS_START,
    API_HINT,
    API_STATS_COMPLETE,
    API_STATS_START,
    getAdminSolutionPath,
    getHardAdminSolutionPath,
    getHardHintStatePath,
    getHintStatePath
} from "../../common/restPaths";
import { GOAL_SENTENCE, HARD_GOAL_SENTENCE } from "../copy/goalCopy";

export interface ClientMode {
    id: Mode;
    /** The name in the switch. */
    label: string;
    /** What the player has to do, in one sentence. */
    goalSentence: string;
    /** Titles of the dialogs that show the progress of this mode. */
    statsTitle: string;
    hallOfFameTitle: string;
    /** localStorage key of the saved board. */
    sessionKey: string;
    /** localStorage key of the saves that the server has not confirmed. */
    pendingSavesKey: string;
    paths: {
        hint: string;
        statsStart: string;
        statsComplete: string;
        hallOfFame: string;
        hintState: (puzzle: Puzzle) => string;
        adminSolution: (puzzle: Puzzle) => string;
    };
    /**
     * The puzzle has real-day streak days. A solve carries the date of the device, and a solve of a puzzle
     * that the player solved before is still sent, because the server may add a streak day for it.
     */
    hasStreakDays: boolean;
    /** The puzzles of one date differ by weekday, so the date picker has a weekday row. */
    hasWeekdays: boolean;
    /** The year screens (every date solved, share image) are about the normal dates only. */
    hasYearScreens: boolean;
    /** The mode that the solved notice offers for today's puzzle, or null. */
    offersMode: Mode | null;
    /** The weekday that names a puzzle of this mode, 0-6 with Sunday as 0. Null when the mode has no weekdays. */
    weekdayOf: (puzzle: Puzzle) => number | null;
    /** The puzzle of a date and a weekday. A mode without weekdays ignores the weekday. */
    puzzleWith: (date: PuzzleDate, weekday: number) => Puzzle;
    /** The puzzle in the fields of a stored board or save. Null when a field is missing. */
    readPuzzle: (stored: Record<string, unknown> | undefined) => Puzzle | null;
    /** The puzzle that a calendar date opens in this mode. */
    puzzleOnDate: (date: PuzzleDate, now: Date) => Puzzle;
    /** The most recent puzzle before `from` that is not solved. Null when every puzzle is solved. */
    nextUnsolved: (solved: readonly Puzzle[], from: Puzzle, now: Date) => Puzzle | null;
    /** The current and the longest streak. */
    streaks: (solved: readonly Puzzle[], streakDays: readonly string[], now: Date) => { current: number; max: number };
}

const hardOnly = (puzzles: readonly Puzzle[]): HardPuzzle[] =>
    puzzles.filter((puzzle): puzzle is HardPuzzle => puzzle.mode === "hard");

const isNumber = (value: unknown): value is number => typeof value === "number";

// The normal keys are the ones that stored boards and saves already use. They never change.
export const CLIENT_MODES: Readonly<Record<Mode, ClientMode>> = {
    normal: {
        id: "normal",
        label: "Normal",
        goalSentence: GOAL_SENTENCE,
        statsTitle: "Statistics",
        hallOfFameTitle: "Hall of Fame",
        sessionKey: "calendar-puzzle-session",
        pendingSavesKey: "calendar-puzzle-pending-saves",
        paths: {
            hint: API_HINT,
            statsStart: API_STATS_START,
            statsComplete: API_STATS_COMPLETE,
            hallOfFame: API_HALL_OF_FAME,
            hintState: puzzle => getHintStatePath(puzzle),
            adminSolution: puzzle => getAdminSolutionPath(puzzle)
        },
        hasStreakDays: false,
        hasWeekdays: false,
        hasYearScreens: true,
        offersMode: "hard",
        weekdayOf: () => null,
        puzzleWith: ({ month, day }) => ({ mode: "normal", month, day }),
        readPuzzle: stored => {
            const { month, day } = stored ?? {};
            return isNumber(month) && isNumber(day) ? { mode: "normal", month, day } : null;
        },
        // Only the month and day: the date may be a puzzle of another mode, which carries its own mode and weekday
        puzzleOnDate: ({ month, day }) => ({ mode: "normal", month, day }),
        nextUnsolved: (solved, from) => {
            const next = findLastUnsolvedDate([...solved], from);
            return next && { mode: "normal", ...next };
        },
        // The streak of the normal mode counts the dates of the calendar, not the days of the year
        streaks: solved => calculateStreaks([...solved])
    },
    hard: {
        id: "hard",
        label: "Hard",
        goalSentence: HARD_GOAL_SENTENCE,
        statsTitle: "Hard statistics",
        hallOfFameTitle: "Hard Hall of Fame",
        sessionKey: "calendar-puzzle-session-hard",
        pendingSavesKey: "calendar-puzzle-pending-saves-hard",
        paths: {
            hint: API_HARD_HINT,
            statsStart: API_HARD_STATS_START,
            statsComplete: API_HARD_STATS_COMPLETE,
            hallOfFame: API_HARD_HALL_OF_FAME,
            hintState: puzzle => getHardHintStatePath(puzzle as HardPuzzle),
            adminSolution: puzzle => getHardAdminSolutionPath(puzzle as HardPuzzle)
        },
        hasStreakDays: true,
        hasWeekdays: true,
        hasYearScreens: false,
        offersMode: null,
        weekdayOf: puzzle => (puzzle.mode === "hard" ? puzzle.weekday : null),
        puzzleWith: ({ month, day }, weekday) => ({ mode: "hard", month, day, weekday }),
        readPuzzle: stored => {
            const { month, day, weekday } = stored ?? {};
            return isNumber(month) && isNumber(day) && isNumber(weekday) ? { mode: "hard", month, day, weekday } : null;
        },
        puzzleOnDate: (date, now) => hardPuzzleOf(date, now),
        nextUnsolved: (solved, _from, now) => findLastUnsolvedHardPuzzle(hardOnly(solved), now),
        streaks: (_solved, streakDays, now) => calculateHardStreaks(streakDays, now)
    }
};

export const MODE_LIST: readonly ClientMode[] = [CLIENT_MODES.normal, CLIENT_MODES.hard];

export const clientModeOf = (puzzle: Puzzle): ClientMode => CLIENT_MODES[puzzle.mode];
