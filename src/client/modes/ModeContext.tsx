import type React from "react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MODES } from "../../common/modes/index";
import type { Mode } from "../../common/modes/types";
import type { Puzzle } from "../../common/puzzle";
import { canFlip, FLIP_ATTRIBUTE, FLIP_IN_MS, FLIP_OUT_MS, type ModeFlip } from "./flip";

const STORAGE_KEY = "calendar-puzzle-mode";

interface ModeContextValue {
    mode: Mode;
    /** The phase of the flip between the boards. A switch plays in two halves, so the mode changes in the middle. */
    flip: ModeFlip;
    /**
     * A mode with a puzzle starts on that puzzle, and the puzzle comes back as `startPuzzle`.
     * Without a puzzle, the game starts on today's puzzle, or on its saved board.
     */
    startPuzzle: Puzzle | null;
    /**
     * Switches the mode with a flip of the board. The switch is immediate when the mode does not change,
     * when the player asked for less motion, or where the browser cannot animate. A call during a flip does nothing.
     */
    setMode: (mode: Mode, startPuzzle?: Puzzle) => void;
    /**
     * The puzzles of today that the game already checked for "solved". It lives here because a switch
     * restarts the layout, and the notice must not come back with it.
     */
    checkedToday: Set<string>;
    /** The game that opened the start puzzle says so, so a later restart of the layout (a rotation) does not open it again. */
    clearStartPuzzle: () => void;
}

const ModeContext = createContext<ModeContextValue | null>(null);

const isMode = (value: unknown): value is Mode => Object.keys(MODES).includes(value as string);

/** The mode of the last visit. A stored value that is not a mode reads as normal. */
const loadMode = (): Mode => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return isMode(stored) ? stored : "normal";
    }
    catch {
        return "normal";
    }
};

const storeMode = (mode: Mode): void => {
    try {
        localStorage.setItem(STORAGE_KEY, mode);
    }
    catch {
        // Without storage, the mode lasts until the page closes
    }
};

export const ModeProvider = ({ children, initialMode, initialStartPuzzle }: {
    children: React.ReactNode;
    initialMode?: Mode;
    /** For tests and stories: the puzzle that the first game opens */
    initialStartPuzzle?: Puzzle;
}) => {
    const [mode, setModeState] = useState<Mode>(() => initialMode ?? loadMode());
    const [startPuzzle, setStartPuzzle] = useState<Puzzle | null>(initialStartPuzzle ?? null);

    const [flip, setFlip] = useState<ModeFlip>("idle");
    const [checkedToday] = useState(() => new Set<string>());
    // Refs, so `setMode` stays one function and sees the latest values
    const modeRef = useRef(mode);
    const flipRef = useRef<ModeFlip>("idle");
    const timers = useRef<number[]>([]);

    // The root element carries the phase. Before the paint, so the new board starts its turn in the first frame.
    useLayoutEffect(() => {
        const root = document.documentElement;
        if (flip === "idle") {
            root.removeAttribute(FLIP_ATTRIBUTE);
        }
        else {
            root.setAttribute(FLIP_ATTRIBUTE, flip);
        }
    }, [flip]);

    useEffect(() => () => {
        timers.current.forEach(window.clearTimeout);
        document.documentElement.removeAttribute(FLIP_ATTRIBUTE);
    }, []);

    const applyMode = useCallback((next: Mode, start?: Puzzle) => {
        storeMode(next);
        modeRef.current = next;
        setStartPuzzle(start ?? null);
        setModeState(next);
    }, []);

    const setMode = useCallback((next: Mode, start?: Puzzle) => {
        if (flipRef.current !== "idle") {
            return;
        }
        if (next === modeRef.current || !canFlip()) {
            applyMode(next, start);
            return;
        }
        const enter = (phase: ModeFlip) => {
            flipRef.current = phase;
            setFlip(phase);
        };
        enter("out");
        timers.current.push(window.setTimeout(() => {
            applyMode(next, start);
            enter("in");
            timers.current.push(window.setTimeout(() => enter("idle"), FLIP_IN_MS));
        }, FLIP_OUT_MS));
    }, [applyMode]);

    const clearStartPuzzle = useCallback(() => setStartPuzzle(null), []);

    const value = useMemo(
        () => ({ mode, flip, startPuzzle, setMode, checkedToday, clearStartPuzzle }),
        [mode, flip, startPuzzle, setMode, checkedToday, clearStartPuzzle]
    );
    return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
};

export const useMode = (): ModeContextValue => {
    const context = useContext(ModeContext);
    if (!context) {
        throw new Error("useMode must be used within a ModeProvider");
    }
    return context;
};
