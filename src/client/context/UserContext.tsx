import type React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Mode } from "../../common/modes/types.js";
import { isSamePuzzle, puzzlesOf, type NormalPuzzle, type Puzzle } from "../../common/puzzle.js";
import type { AccountUser, MeResponse, UserSettings } from "../../common/restTypes.js";
import type { SavingNoticeKind } from "../copy/savingCopy";
import { useSavingPause } from "./useSavingPause";
import { USER_CHANGED_EVENT } from "../service/serverStatus.js";
import { clearCsrfToken, getCsrfToken } from "../service/csrfService";
import { logToServer } from "../service/logService.js";
import { saveUserSettings } from "../service/puzzleService.js";
import { API_AUTH_ME, AUTH_LOGOUT, SIGN_IN_ERROR } from "../../common/restPaths.js";

export type User = AccountUser;

/** What an account has done in one mode. */
export interface ModeProgress {
    completed: Puzzle[];
    played: Puzzle[];
}

const NO_PROGRESS: Readonly<Record<Mode, ModeProgress>> = {
    easy: { completed: [], played: [] },
    normal: { completed: [], played: [] },
    hard: { completed: [], played: [] }
};

interface UserContextValue {
    user: User | null;
    /** The normal mode dates. The year screens read them. */
    completedDates: NormalPuzzle[];
    playedDates: NormalPuzzle[];
    /** The progress of each mode */
    progress: Readonly<Record<Mode, ModeProgress>>;
    /** The real days (YYYY-MM-DD) of the hard mode streak */
    streakDays: string[];
    loading: boolean;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
    addCompletedDate: (puzzle: Puzzle) => void;
    addPlayedDate: (puzzle: Puzzle) => void;
    /** A real day (YYYY-MM-DD) on which the player solved that day's hard puzzle */
    addStreakDay: (day: string) => void;
    tokenBalance: number;
    settings: UserSettings;
    setTokenBalance: (balance: number) => void;
    adjustTokenBalance: (delta: number) => void;
    updateSettings: (patch: UserSettings) => Promise<void>;
    /** The database does not answer: account features wait */
    savingPaused: boolean;
    sentSolves: Puzzle[];
    savingNotice: SavingNoticeKind | null;
    showSavingNotice: (notice: SavingNoticeKind) => void;
    dismissSavingNotice: () => void;
}

export const UserContext = createContext<UserContextValue | null>(null);

export const UserProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [progress, setProgress] = useState<Readonly<Record<Mode, ModeProgress>>>(NO_PROGRESS);
    const [streakDays, setStreakDays] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [tokenBalance, setTokenBalance] = useState(0);
    const [settings, setSettings] = useState<UserSettings>({});

    // The user whose account data is on screen
    const dataOwnerRef = useRef<string | null>(null);
    const isSignedInRef = useRef(false);
    // useSavingPause needs fetchUser, and fetchUser sets its state
    const setPausedRef = useRef<(paused: boolean) => void>(() => {});

    const clearAccountData = useCallback(() => {
        dataOwnerRef.current = null;
        setProgress(NO_PROGRESS);
        setStreakDays([]);
        setTokenBalance(0);
        setSettings({});
    }, []);

    const clearUser = useCallback(() => {
        isSignedInRef.current = false;
        setUser(null);
        clearAccountData();
        setPausedRef.current(false);
        clearCsrfToken();
    }, [clearAccountData]);

    const fetchUser = useCallback(async () => {
        try {
            const res = await fetch(API_AUTH_ME, {
                credentials: "include"
            });
            // A signed-out answer is a 200. Any other status says nothing about the login.
            if (!res.ok) {
                if (!isSignedInRef.current) {
                    clearUser();
                }
                return;
            }
            const data = await res.json() as MeResponse;
            if (!data.user) {
                clearUser();
                return;
            }

            isSignedInRef.current = true;
            setUser(data.user);
            if (data.accountDataAvailable === false) {
                // Keep what is on screen, unless it belongs to someone else
                if (dataOwnerRef.current !== data.user.id) {
                    clearAccountData();
                }
                setPausedRef.current(true);
            }
            else {
                dataOwnerRef.current = data.user.id;
                // A server without a mode sends no lists for it
                setProgress({
                    easy: {
                        completed: (data.easy?.completed ?? []).map(puzzle => ({ mode: "easy", ...puzzle })),
                        played: (data.easy?.played ?? []).map(puzzle => ({ mode: "easy", ...puzzle }))
                    },
                    normal: {
                        completed: (data.completedDates || []).map(date => ({ mode: "normal", ...date })),
                        played: (data.playedDates || []).map(date => ({ mode: "normal", ...date }))
                    },
                    hard: {
                        completed: (data.hard?.completed ?? []).map(puzzle => ({ mode: "hard", ...puzzle })),
                        played: (data.hard?.played ?? []).map(puzzle => ({ mode: "hard", ...puzzle }))
                    }
                });
                setStreakDays(data.hard?.streakDays ?? []);
                setTokenBalance(data.tokenBalance ?? 0);
                setSettings(data.settings ?? {});
                setPausedRef.current(false);
            }

            // Fetch CSRF token separately after authenticated session is established
            getCsrfToken().catch(err => {
                logToServer("error", "UserContext: Failed to fetch CSRF token", err);
            });
        }
        catch (error) {
            logToServer("error", "UserContext: Failed to fetch user", error);
            if (!isSignedInRef.current) {
                clearUser();
            }
        }
        finally {
            setLoading(false);
        }
    }, [clearUser, clearAccountData]);

    useEffect(() => {
        fetchUser().catch(() => {});
    }, [fetchUser]);

    useEffect(() => {
        const handleUnauthorized = () => {
            clearUser();
        };

        window.addEventListener("app:unauthorized", handleUnauthorized);
        return () => window.removeEventListener("app:unauthorized", handleUnauthorized);
    }, [clearUser]);

    // The back/forward cache can restore this page with the user from before the visitor left.
    // The visitor may have logged in or out since then, so ask the server again.
    useEffect(() => {
        const handlePageShow = (event: PageTransitionEvent) => {
            if (event.persisted) {
                fetchUser().catch(() => {});
            }
        };

        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, [fetchUser]);

    useEffect(() => {
        const handleUserChanged = () => {
            fetchUser().catch(() => {});
        };

        window.addEventListener(USER_CHANGED_EVENT, handleUserChanged);
        return () => window.removeEventListener(USER_CHANGED_EVENT, handleUserChanged);
    }, [fetchUser]);

    const logout = useCallback(async () => {
        const headers: Record<string, string> = {};
        try {
            const csrfToken = await getCsrfToken();
            if (csrfToken) {
                headers["X-CSRF-Token"] = csrfToken;
            }
        }
        catch (err) {
            logToServer("error", "UserContext: Failed to get CSRF token for logout", err);
        }

        try {
            await fetch(AUTH_LOGOUT, {
                method: "POST",
                headers,
                credentials: "include"
            });
        }
        catch (err) {
            logToServer("error", "UserContext: Logout request failed", err);
        }
        clearUser();
    }, [clearUser]);

    // A puzzle goes into the list of its own mode, and never into another
    const addToProgress = useCallback((puzzle: Puzzle, list: keyof ModeProgress) => {
        setProgress(prev => {
            // Avoid duplicates
            if (prev[puzzle.mode][list].some(other => isSamePuzzle(other, puzzle))) {
                return prev;
            }
            return { ...prev, [puzzle.mode]: { ...prev[puzzle.mode], [list]: [...prev[puzzle.mode][list], puzzle] } };
        });
    }, []);

    const addCompletedDate = useCallback((puzzle: Puzzle) => addToProgress(puzzle, "completed"), [addToProgress]);
    const addPlayedDate = useCallback((puzzle: Puzzle) => addToProgress(puzzle, "played"), [addToProgress]);
    const addStreakDay = useCallback((day: string) => {
        setStreakDays(prev => (prev.includes(day) ? prev : [...prev, day].sort()));
    }, []);

    const adjustTokenBalance = useCallback((delta: number) => {
        setTokenBalance(prev => prev + delta);
    }, []);

    // Optimistic: the UI follows the choice at once; a failed save only logs,
    // and the next /me read shows the stored value.
    const updateSettings = useCallback(async (patch: UserSettings) => {
        setSettings(prev => ({ ...prev, ...patch }));
        try {
            await saveUserSettings(patch);
        }
        catch (error) {
            logToServer("error", "UserContext: Failed to save settings", error);
        }
    }, []);

    const { savingPaused, setPaused, sentSolves, notice: savingNotice, showSavingNotice, dismissSavingNotice } = useSavingPause({
        userId: user?.id ?? null,
        loading,
        refreshUser: fetchUser,
        addPlayedDate,
        addCompletedDate
    });
    setPausedRef.current = setPaused;

    // The server sends an incomplete Google sign-in back here. Only a server fault is news to the player.
    useEffect(() => {
        const code = new URLSearchParams(window.location.search).get("error");
        if (code !== SIGN_IN_ERROR.failed && code !== SIGN_IN_ERROR.unavailable) {
            return;
        }
        if (code === SIGN_IN_ERROR.unavailable) {
            showSavingNotice("signin-failed");
        }
        window.history.replaceState(window.history.state, "", window.location.pathname);
    }, [showSavingNotice]);

    const contextValue = useMemo(() => ({
        user,
        completedDates: puzzlesOf("normal", progress.normal.completed),
        playedDates: puzzlesOf("normal", progress.normal.played),
        progress,
        streakDays,
        loading,
        logout,
        refreshUser: fetchUser,
        addCompletedDate,
        addPlayedDate,
        addStreakDay,
        tokenBalance,
        settings,
        setTokenBalance,
        adjustTokenBalance,
        updateSettings,
        savingPaused,
        sentSolves,
        savingNotice,
        showSavingNotice,
        dismissSavingNotice
    }), [user, progress, streakDays, loading, logout, fetchUser, addCompletedDate, addPlayedDate, addStreakDay, tokenBalance, settings, adjustTokenBalance, updateSettings,
        savingPaused, sentSolves, savingNotice, showSavingNotice, dismissSavingNotice]);

    return (
        <UserContext.Provider value={contextValue}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = (): UserContextValue => {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error("useUser must be used within a UserProvider");
    }
    return context;
};
