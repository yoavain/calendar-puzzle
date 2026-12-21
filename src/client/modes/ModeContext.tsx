import type React from "react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Mode } from "../../common/modes/types";
import type { Puzzle } from "../../common/puzzle";

const STORAGE_KEY = "calendar-puzzle-mode";

interface ModeContextValue {
    mode: Mode;
    /**
     * A mode with a puzzle starts on that puzzle, and the puzzle comes back as `startPuzzle`.
     * Without a puzzle, the game starts on today's puzzle, or on its saved board.
     */
    startPuzzle: Puzzle | null;
    setMode: (mode: Mode, startPuzzle?: Puzzle) => void;
    /** The game that opened the start puzzle says so, so a later restart of the layout (a rotation) does not open it again. */
    clearStartPuzzle: () => void;
}

const ModeContext = createContext<ModeContextValue | null>(null);

const isMode = (value: unknown): value is Mode => value === "normal" || value === "hard";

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

    const setMode = useCallback((next: Mode, start?: Puzzle) => {
        storeMode(next);
        setStartPuzzle(start ?? null);
        setModeState(next);
    }, []);

    const clearStartPuzzle = useCallback(() => setStartPuzzle(null), []);

    const value = useMemo(() => ({ mode, startPuzzle, setMode, clearStartPuzzle }), [mode, startPuzzle, setMode, clearStartPuzzle]);
    return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
};

export const useMode = (): ModeContextValue => {
    const context = useContext(ModeContext);
    if (!context) {
        throw new Error("useMode must be used within a ModeProvider");
    }
    return context;
};
