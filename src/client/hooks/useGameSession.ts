import type { Piece } from "../../common/types";
import type { Mode } from "../../common/modes/types";
import type { Puzzle } from "../../common/puzzle";
import { CLIENT_MODES } from "../modes/clientModes";

/**
 * Session data stored in localStorage, one entry for each mode.
 * Contains the current puzzle, piece states, and whether the puzzle was solved.
 */
export interface SessionData {
    date: Puzzle;
    pieces: Piece[];
    isSolved: boolean;
}

const isNumber = (value: unknown): value is number => typeof value === "number";

/**
 * A stored board names its puzzle by month and day, and the hard mode adds the weekday.
 * A board from before the modes has no mode field: the key it sits under tells the mode.
 */
const readSession = (mode: Mode, stored: unknown): SessionData | null => {
    const data = stored as { date?: Record<string, unknown>; pieces?: unknown; isSolved?: unknown } | null;
    const { month, day, weekday } = data?.date ?? {};
    if (!isNumber(month) || !isNumber(day) || !Array.isArray(data?.pieces)) {
        return null;
    }
    let date: Puzzle;
    if (mode === "hard") {
        if (!isNumber(weekday)) {
            return null;
        }
        date = { mode, month, day, weekday };
    }
    else {
        date = { mode, month, day };
    }
    return { date, pieces: data.pieces as Piece[], isSolved: data.isSolved === true };
};

/**
 * Save session data to localStorage.
 * Silently fails if localStorage is unavailable.
 */
export const saveSession = (data: SessionData): void => {
    try {
        localStorage.setItem(CLIENT_MODES[data.date.mode].sessionKey, JSON.stringify(data));
    }
    catch {
        // Silently fail if localStorage is unavailable
    }
};

/**
 * Load session data of a mode from localStorage.
 * Returns null if no session exists or if data is corrupted.
 */
export const loadSession = (mode: Mode): SessionData | null => {
    try {
        const stored = localStorage.getItem(CLIENT_MODES[mode].sessionKey);
        if (!stored) {
            return null;
        }
        return readSession(mode, JSON.parse(stored));
    }
    catch {
        return null;
    }
};

/**
 * Clear session data of a mode from localStorage.
 * Silently fails if localStorage is unavailable.
 */
export const clearSession = (mode: Mode): void => {
    try {
        localStorage.removeItem(CLIENT_MODES[mode].sessionKey);
    }
    catch {
        // Silently fail
    }
};
