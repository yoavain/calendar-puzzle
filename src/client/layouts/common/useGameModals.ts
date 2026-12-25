import { useCallback, useEffect, useRef, useState } from "react";
import { isSamePuzzle, puzzleKey, puzzleOfDate, type Puzzle } from "../../../common/puzzle";
import { clientModeOf } from "../../modes/clientModes";
import type { User } from "../../context/UserContext";
import type { UserSettings } from "../../../common/restTypes";
import { useHardIntro } from "./useHardIntro";

/** What a solve shows in the stats dialog. Without a next puzzle, every puzzle is solved. */
export interface SolveResult {
    solvedDate: Puzzle;
    nextDate: Puzzle | null;
}

/** Today's puzzle in the mode of the given puzzle */
const todayOf = (puzzle: Puzzle): Puzzle => puzzleOfDate(puzzle.mode, new Date());

/** Names a puzzle of one mode in the set of checked puzzles */
const checkKey = (puzzle: Puzzle): string => `${puzzle.mode}|${puzzleKey(puzzle)}`;

/**
 * Manages all modal open/close state and what follows a solve.
 */
export function useGameModals({
    user,
    userLoading,
    completedDates,
    currentDate,
    settings,
    onTokenIntroSeen,
    onHardIntroSeen,
    savingPaused,
    sentSolves,
    isSavingNoticeOpen,
    checkedToday
}: {
    user: User | null;
    userLoading: boolean;
    completedDates: Puzzle[];
    currentDate: Puzzle;
    settings: UserSettings;
    onTokenIntroSeen: () => void;
    onHardIntroSeen: () => void;
    savingPaused: boolean;
    sentSolves: Puzzle[];
    isSavingNoticeOpen: boolean;
    /** Today's puzzles that were already checked, kept across mode switches */
    checkedToday: Set<string>;
}) {
    const [isStatsOpen, setIsStatsOpen] = useState(false);
    const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
    const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    // Kept after the dialog closes, so its title and buttons don't change while it fades out.
    const [solveResult, setSolveResult] = useState<SolveResult | null>(null);
    const [isSolvedNoticeRequested, setIsSolvedNoticeRequested] = useState(false);
    const [solvedNoticeNextDate, setSolvedNoticeNextDate] = useState<Puzzle | null>(null);
    const [isYearCompleteOpen, setIsYearCompleteOpen] = useState(false);
    const [isTokenConfirmOpen, setIsTokenConfirmOpen] = useState(false);

    const pendingSolveRef = useRef<Puzzle | null>(null);
    const statsAutoOpenTimeoutRef = useRef<number | null>(null);

    // The stats timer outlives several renders, so it reads the latest dates from here.
    const completedDatesRef = useRef(completedDates);
    completedDatesRef.current = completedDates;
    const currentDateRef = useRef(currentDate);
    currentDateRef.current = currentDate;

    const noteSolve = useCallback((solvedDate: Puzzle) => {
        pendingSolveRef.current = solvedDate;
        setIsSolvedNoticeRequested(false);
        // The solve reaches completedDates soon after, and must not read as "already solved".
        if (isSamePuzzle(solvedDate, todayOf(solvedDate))) {
            checkedToday.add(checkKey(solvedDate));
        }
    }, [checkedToday]);

    const openStatsAfterSolve = useCallback(() => {
        const solvedDate = pendingSolveRef.current;
        pendingSolveRef.current = null;
        if (solvedDate) {
            setSolveResult({
                solvedDate,
                nextDate: clientModeOf(solvedDate).nextUnsolved([...completedDatesRef.current, solvedDate], solvedDate, new Date())
            });
        }
        setIsStatsOpen(true);
    }, []);

    // Clear the auto-open timer on unmount to avoid setState on an unmounted component
    useEffect(() => () => {
        if (statsAutoOpenTimeoutRef.current !== null) {
            window.clearTimeout(statsAutoOpenTimeoutRef.current);
        }
    }, []);

    // On page load or after login, say so if today is already solved.
    const hasYearScreens = clientModeOf(currentDate).hasYearScreens;
    useEffect(() => {
        const today = todayOf(currentDateRef.current);
        if (!userLoading && user && !savingPaused && !checkedToday.has(checkKey(today))) {
            // A solve that was sent late is this player's recent solve, not old news
            if (sentSolves.some(solved => isSamePuzzle(solved, today))) {
                checkedToday.add(checkKey(today));
            }
            else if (completedDates.some(solved => isSamePuzzle(solved, today))) {
                checkedToday.add(checkKey(today));
                const nextDate = clientModeOf(today).nextUnsolved(completedDates, today, new Date());
                if (nextDate) {
                    setSolvedNoticeNextDate(nextDate);
                    setIsSolvedNoticeRequested(true);
                }
                else if (hasYearScreens) {
                    // Every date is solved. This is deliberately not remembered between visits.
                    setIsYearCompleteOpen(true);
                }
                else {
                    // Every puzzle of this mode is solved, and it has no year screen: the notice stays plain
                    setSolvedNoticeNextDate(null);
                    setIsSolvedNoticeRequested(true);
                }
            }
        }
    }, [hasYearScreens, userLoading, user, completedDates, savingPaused, sentSolves, checkedToday]);

    // The notice is about the date the player just left, so it closes with a date change.
    // The game history copies the date on every move, so this compares the values.
    const noticeDateRef = useRef(currentDate);
    useEffect(() => {
        if (!isSamePuzzle(noticeDateRef.current, currentDate)) {
            setIsSolvedNoticeRequested(false);
        }
        noticeDateRef.current = currentDate;
    }, [currentDate]);

    // The intro is "requested" once per session for a user who has not seen it,
    // and shown only while no other dialog is open, so it never stacks.
    const [isTokenIntroRequested, setIsTokenIntroRequested] = useState(false);
    const hasRequestedTokenIntroRef = useRef(false);

    useEffect(() => {
        // While paused the settings are unknown, so the intro waits
        if (!userLoading && user && !savingPaused && !settings.tokenIntroSeen && !hasRequestedTokenIntroRef.current) {
            hasRequestedTokenIntroRef.current = true;
            setIsTokenIntroRequested(true);
        }
    }, [userLoading, user, savingPaused, settings.tokenIntroSeen]);

    const isAnyOtherModalOpen = isStatsOpen || isIssueModalOpen || isHelpModalOpen || isShareOpen
        || isYearCompleteOpen || isTokenConfirmOpen;
    const isTokenIntroOpen = isTokenIntroRequested && !isAnyOtherModalOpen;

    // The announcement of the hard mode waits for every other dialog, so it never stacks on one.
    // The solved notice and the saving notice wait for it in turn.
    const hardIntro = useHardIntro({
        user,
        userLoading,
        settings,
        savingPaused,
        offersHardMode: clientModeOf(currentDate).offersMode === "hard",
        isHardMode: currentDate.mode === "hard",
        onSeen: onHardIntroSeen
    });
    const isHardIntroOpen = hardIntro.isRequested && !isAnyOtherModalOpen && !isTokenIntroOpen && !isSavingNoticeOpen;

    const closeTokenIntro = useCallback(() => {
        setIsTokenIntroRequested(false);
        if (!settings.tokenIntroSeen) {
            onTokenIntroSeen();
        }
    }, [settings.tokenIntroSeen, onTokenIntroSeen]);

    return {
        // Refs and setters needed by handlers in useGameController
        noteSolve,
        openStatsAfterSolve,
        statsAutoOpenTimeoutRef,
        setIsStatsOpen,
        setIsSolvedNoticeRequested,
        setIsYearCompleteOpen,
        setIsTokenConfirmOpen,

        // Structured modal state consumed by layouts
        modals: {
            stats: {
                isOpen: isStatsOpen,
                solveResult,
                open: () => {
                    setSolveResult(null);
                    setIsStatsOpen(true);
                },
                close: () => {
                    setIsStatsOpen(false);
                    if (solveResult && !solveResult.nextDate && clientModeOf(solveResult.solvedDate).hasYearScreens) {
                        setIsYearCompleteOpen(true);
                    }
                }
            },
            issue: {
                isOpen: isIssueModalOpen,
                open: () => setIsIssueModalOpen(true),
                close: () => setIsIssueModalOpen(false)
            },
            help: {
                isOpen: isHelpModalOpen,
                open: () => setIsHelpModalOpen(true),
                close: () => setIsHelpModalOpen(false)
            },
            solvedNotice: {
                // It waits for any dialog and for a saving notice, which takes the same place,
                // so its time doesn't run out unseen behind one.
                isOpen: isSolvedNoticeRequested && !isAnyOtherModalOpen && !isTokenIntroOpen && !isHardIntroOpen && !isSavingNoticeOpen,
                nextDate: solvedNoticeNextDate,
                close: () => setIsSolvedNoticeRequested(false)
            },
            share: {
                isOpen: isShareOpen,
                open: () => setIsShareOpen(true),
                close: () => setIsShareOpen(false)
            },
            yearComplete: {
                isOpen: isYearCompleteOpen,
                open: () => setIsYearCompleteOpen(true),
                close: () => setIsYearCompleteOpen(false)
            },
            tokenConfirm: {
                isOpen: isTokenConfirmOpen,
                open: () => setIsTokenConfirmOpen(true),
                close: () => setIsTokenConfirmOpen(false)
            },
            hardIntro: {
                isOpen: isHardIntroOpen,
                close: hardIntro.close
            },
            tokenIntro: {
                isOpen: isTokenIntroOpen,
                isFirstView: !settings.tokenIntroSeen,
                open: () => setIsTokenIntroRequested(true),
                close: closeTokenIntro
            }
        }
    };
}
