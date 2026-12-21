import React, { useMemo } from "react";
import type { ReactNode } from "react";
import { UserContext } from "../context/UserContext";
import type { User } from "../context/UserContext";
import type { PuzzleDate } from "../../common/types";
import type { Puzzle } from "../../common/puzzle";
import type { HardPuzzleDate, UserSettings } from "../../common/restTypes";

export const MOCK_USER_REGULAR: User = {
    id: "story-user",
    isAdmin: false,
    email: "story@example.com",
    name: "Story User",
    avatarUrl: null
};

export const MOCK_USER_ADMIN: User = {
    ...MOCK_USER_REGULAR,
    id: "story-admin",
    isAdmin: true,
    name: "Admin User"
};

// Stable empty defaults. A `= []` default builds a new array on every render, which
// would change the memoized context value each time. The two lists get their own
// constant, so a future push to one cannot show up in the other.
const NO_COMPLETED_DATES: PuzzleDate[] = [];
const NO_PLAYED_DATES: PuzzleDate[] = [];
const NO_HARD: HardPuzzleDate[] = [];
const NO_STREAK_DAYS: string[] = [];
const NO_SETTINGS: UserSettings = {};
const noop = () => {};
const noopAsync = async () => {};

interface Props {
    children: ReactNode;
    user?: User | null;
    completedDates?: PuzzleDate[];
    playedDates?: PuzzleDate[];
    /** The hard puzzles that the account solved and started, and the days of its hard streak */
    hardCompleted?: HardPuzzleDate[];
    hardPlayed?: HardPuzzleDate[];
    streakDays?: string[];
    loading?: boolean;
    tokenBalance?: number;
    settings?: UserSettings;
    setTokenBalance?: (balance: number) => void;
    adjustTokenBalance?: (delta: number) => void;
    updateSettings?: (patch: UserSettings) => Promise<void>;
    addCompletedDate?: (date: PuzzleDate) => void;
    savingPaused?: boolean;
}

export const MockUserProvider = ({
    children,
    user = null,
    completedDates = NO_COMPLETED_DATES,
    playedDates = NO_PLAYED_DATES,
    hardCompleted = NO_HARD,
    hardPlayed = NO_HARD,
    streakDays = NO_STREAK_DAYS,
    loading = false,
    tokenBalance = 0,
    settings = NO_SETTINGS,
    setTokenBalance = noop,
    adjustTokenBalance = noop,
    updateSettings = noopAsync,
    addCompletedDate = noop,
    savingPaused = false
}: Props) => {
    const value = useMemo(() => {
        const completed = completedDates.map((date): Puzzle => ({ mode: "normal", ...date }));
        const played = playedDates.map((date): Puzzle => ({ mode: "normal", ...date }));
        return {
            user,
            completedDates: completed,
            playedDates: played,
            progress: {
                normal: { completed, played },
                hard: {
                    completed: hardCompleted.map((puzzle): Puzzle => ({ mode: "hard", ...puzzle })),
                    played: hardPlayed.map((puzzle): Puzzle => ({ mode: "hard", ...puzzle }))
                }
            },
            streakDays,
            loading,
            logout: async () => {},
            refreshUser: async () => {},
            addCompletedDate,
            addPlayedDate: () => {},
            addStreakDay: noop,
            tokenBalance,
            settings,
            setTokenBalance,
            adjustTokenBalance,
            updateSettings,
            savingPaused,
            sentSolves: [],
            savingNotice: null,
            showSavingNotice: noop,
            dismissSavingNotice: noop
        };
    }, [user, completedDates, playedDates, hardCompleted, hardPlayed, streakDays, loading, tokenBalance, settings,
        setTokenBalance, adjustTokenBalance, updateSettings, addCompletedDate, savingPaused]);

    return (
        <UserContext.Provider value={value}>
            {children}
        </UserContext.Provider>
    );
};
