import { useEffect, useRef } from "react";
import type { GameState } from "../../../common/types";
import { isSamePuzzle, puzzleKey, type Puzzle } from "../../../common/puzzle";
import { toSolvedOn } from "../../../common/progress/hard";
import { clientModeOf } from "../../modes/clientModes";
import { addPendingSave, hasPendingSave, sendPendingSave, type PendingSave } from "../../service/pendingSaves";
import type { User } from "../../context/UserContext";

/**
 * Syncs puzzle start/completion events to the server and reports earned hint tokens.
 * Tracks which puzzles have already been reported to avoid duplicate calls.
 * Each event is stored first and removed when the server confirms it, so a failure loses nothing.
 */
export function useServerSync({
    user,
    userLoading,
    gameState,
    playedDates,
    completedDates,
    addPlayedDate,
    addCompletedDate,
    addStreakDay,
    onTokenGranted,
    savingPaused,
    onSolveDeferred,
    onSolveWithoutToken,
    onSignInNeeded
}: {
    user: User | null;
    userLoading: boolean;
    gameState: GameState;
    /** What the account has done in the mode of the board */
    playedDates: Puzzle[];
    completedDates: Puzzle[];
    addPlayedDate: (puzzle: Puzzle) => void;
    addCompletedDate: (puzzle: Puzzle) => void;
    /** The server counted the day of a hard solve for the streak */
    addStreakDay: (day: string) => void;
    onTokenGranted: () => void;
    savingPaused: boolean;
    /** A solve that is stored on this device and not yet on the server */
    onSolveDeferred: () => void;
    /** The server answered a solve, and no token follows */
    onSolveWithoutToken: () => void;
    /** A solve is stored on this device, and the login has expired */
    onSignInNeeded: () => void;
}) {
    const startedDatesRef = useRef<Set<string>>(new Set());
    const completedDatesRef = useRef<Set<string>>(new Set());
    // Tells a solve made now from a solved board that was restored on load
    const previousBoardRef = useRef({
        date: `${gameState.currentDate.mode}|${puzzleKey(gameState.currentDate)}`,
        isSolved: gameState.isSolved && !gameState.solutionRevealed
    });

    useEffect(() => {
        const { currentDate, pieces, isSolved, solutionRevealed } = gameState;
        const date = `${currentDate.mode}|${puzzleKey(currentDate)}`;
        const mode = clientModeOf(currentDate);
        // Only sync completion if user solved it (not solution-revealed)
        const isOwnSolve = isSolved && !solutionRevealed;
        const previous = previousBoardRef.current;
        const isNewSolve = isOwnSolve && !previous.isSolved && previous.date === date;
        previousBoardRef.current = { date, isSolved: isOwnSolve };

        if (!user || userLoading) {
            return;
        }

        const dateKey = `${user.id}|${date}`;
        const isStarted = pieces.some(p => p.position !== null);

        // A save that is already pending belongs to the flush, which sends it without any animation
        if (isStarted && !startedDatesRef.current.has(dateKey)) {
            const alreadyPlayed = playedDates.some(played => isSamePuzzle(played, currentDate));
            if (!alreadyPlayed && !hasPendingSave(user.id, "start", currentDate)) {
                const start: PendingSave = { userId: user.id, date: currentDate, kind: "start" };
                addPendingSave(start);
                if (!savingPaused) {
                    sendPendingSave(start).then(({ outcome }) => {
                        if (outcome === "saved") {
                            addPlayedDate(currentDate);
                        }
                    }).catch(() => {});
                }
            }
            startedDatesRef.current.add(dateKey);
        }

        // A new solve is sent even when the date was handled before: the earlier send may have failed
        if (isOwnSolve && (isNewSolve || !completedDatesRef.current.has(dateKey))) {
            completedDatesRef.current.add(dateKey);
            const alreadyCompleted = completedDates.some(completed => isSamePuzzle(completed, currentDate));
            // A solve made now of a puzzle solved before is still news in a mode with streak days
            const isCountedReplay = alreadyCompleted && mode.hasStreakDays && isNewSolve;
            // A restored board with a pending save belongs to the flush, which sends it without any animation
            if ((alreadyCompleted && !isCountedReplay) || (!isNewSolve && hasPendingSave(user.id, "complete", currentDate))) {
                return;
            }

            // The device date is read now, so a save that is sent after midnight keeps the day of the solve
            const completion: PendingSave = {
                userId: user.id, date: currentDate, kind: "complete", pieces,
                ...(mode.hasStreakDays && { solvedOn: toSolvedOn(new Date()) })
            };
            addPendingSave(completion);
            if (savingPaused) {
                onSolveDeferred();
                return;
            }
            sendPendingSave(completion).then(({ outcome, tokenGranted, streakDayAdded }) => {
                if (outcome === "signed-out") {
                    onSignInNeeded();
                }
                else if (outcome === "failed") {
                    onSolveDeferred();
                }
                else if (outcome === "rejected") {
                    onSolveWithoutToken();
                }
                else {
                    addCompletedDate(currentDate);
                    if (streakDayAdded && completion.kind === "complete" && completion.solvedOn) {
                        addStreakDay(completion.solvedOn);
                    }
                    // Only the server knows whether this was the first solve of the date
                    if (tokenGranted) {
                        onTokenGranted();
                    }
                    else {
                        onSolveWithoutToken();
                    }
                }
            }).catch(() => {});
        }
    }, [user, userLoading, gameState.currentDate, gameState.pieces, gameState.isSolved, gameState.solutionRevealed, playedDates, completedDates,
        addPlayedDate, addCompletedDate, addStreakDay, onTokenGranted, savingPaused, onSolveDeferred, onSolveWithoutToken, onSignInNeeded]);
}
