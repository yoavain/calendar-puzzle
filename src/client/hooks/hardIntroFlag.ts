import { CLIENT_MODES } from "../modes/clientModes";

/**
 * The browser side of the hard mode announcement. It tells a second visit from a first visit,
 * and it remembers a closed announcement for a guest.
 * - Missing: this browser never opened the game. The first visit never shows the announcement.
 *   A browser that holds a saved board from before the announcement has opened the game, so it counts as "visited".
 * - "visited": a visit happened. The next visit shows it.
 * - "seen": the announcement was closed, or the player already uses the hard mode.
 */
export const HARD_INTRO_KEY = "calendar-puzzle-hard-intro";

export type HardIntroFlag = "none" | "visited" | "seen";

/**
 * The flag as this page load found it. A visit writes "visited" at once, and a second copy of the app on the same
 * page (the dev server mounts two) or a restart of the layout (a rotation) must still read the first value.
 * Only "seen" changes it, because a closed announcement stays closed on this page.
 */
let flagAtLoad: HardIntroFlag | null = null;

const readStored = (): HardIntroFlag => {
    try {
        const stored = localStorage.getItem(HARD_INTRO_KEY);
        if (stored === "visited" || stored === "seen") {
            return stored;
        }
        // The first read comes before the first saved board of this visit
        const hasSavedBoard = Object.values(CLIENT_MODES).some(mode => localStorage.getItem(mode.sessionKey) !== null);
        return hasSavedBoard ? "visited" : "none";
    }
    catch {
        // A browser that cannot store the flag counts as "seen": the announcement would otherwise show at every visit.
        return "seen";
    }
};

export const readHardIntroFlag = (): HardIntroFlag => {
    flagAtLoad ??= readStored();
    return flagAtLoad;
};

export const writeHardIntroFlag = (flag: Exclude<HardIntroFlag, "none">): void => {
    if (flag === "seen") {
        flagAtLoad = "seen";
    }
    else if (flagAtLoad === "seen") {
        // A visit never takes back a closed announcement
        return;
    }
    try {
        localStorage.setItem(HARD_INTRO_KEY, flag);
    }
    catch {
        // Silently fail if localStorage is unavailable
    }
};

/** For tests: forget what this page load found, so the next read goes to the storage again. */
export const forgetHardIntroFlagAtLoad = (): void => {
    flagAtLoad = null;
};
