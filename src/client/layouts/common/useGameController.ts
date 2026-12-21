import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type confetti from "canvas-confetti";
import type { DragItem, GameState, Piece as PieceType, Position } from "../../../common/types";
import { isDragItem } from "../../../common/types";
import { getPieceShape, type PieceId } from "../../../common/pieceData";
import { getPieceColor } from "../../utils/pieceColors";
import { prefersReducedMotion } from "../../utils/motion";
import type { Mode } from "../../../common/modes/types";
import { MODES, modeOf } from "../../../common/modes/index";
import { isSamePuzzle, puzzleOfDate, type Puzzle } from "../../../common/puzzle";
import { WEEKDAYS } from "../../../common/consts";
import { getPlacementOrder, getTransformedShape, isValidPlacement, solvedPuzzle } from "../../../common/gameLogic";
import { applyHintPieces, boardMatchesHints, rebuildGameState, updateBoardAndPieces } from "../../../common/boardOperations";
import { countHintPieces, getHintAvailability } from "../../../common/hintTokens";
import { initializePuzzleGame } from "../../../common/initialize";
import { getRandomPuzzleDate } from "../../../common/streakUtils";
import { useGameHistory } from "../../hooks/useGameHistory";
import { getHint, getHintState, getSolution, HintRequestError } from "../../service/puzzleService";
import { clearSession, loadSession } from "../../hooks/useGameSession";
import { logToServer } from "../../service/logService";
import { useUser } from "../../context/UserContext";
import { useMode } from "../../modes/ModeContext";
import { CLIENT_MODES } from "../../modes/clientModes";
import { puzzleForSwitch } from "../../modes/switchPuzzle";
import { debugLogger } from "../../utils/debugLogger";
import { useGameModals } from "./useGameModals";
import { useServerSync } from "./useServerSync";
import { useSessionPersistence } from "./useSessionPersistence";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import { HINT_TOKEN_COPY } from "../../copy/hintTokenCopy";

// Type for invalid drop feedback
export interface InvalidDropCell {
    x: number;
    y: number;
}

/**
 * Get the initial game state of a mode. It opens the start puzzle of a mode switch, or today's puzzle.
 * It restores the saved board when that board is for the same puzzle.
 */
const getInitialGameState = (mode: Mode, startPuzzle: Puzzle | null): { state: GameState } => {
    const puzzle = startPuzzle ?? puzzleOfDate(mode, new Date());
    const session = loadSession(mode);

    if (session && isSamePuzzle(session.date, puzzle)) {
        // Restore from session
        return { state: rebuildGameState(session.pieces, session.date, session.isSolved) };
    }

    // Fresh game
    return { state: initializePuzzleGame(puzzle) };
};

// The confetti library loads on demand. Only a solve needs it, so it stays out of the first page.
// The first placement starts the download. The win then fires without a wait.
const loadConfetti = () => import("canvas-confetti");

type Confetti = typeof confetti;

/** One confetti shape for each piece of the puzzle, in the colour of the piece, and a gold share of all shapes. */
const firePieceConfetti = (confettiFn: Confetti, pieceIds: readonly PieceId[]) => {
    const perPiece = Math.floor(160 / pieceIds.length);
    const burst = (particleCount: number, shapes: confetti.Shape[], colors: string[]) => {
        confettiFn({ origin: { y: 0.7 }, zIndex: 2000, spread: 110, startVelocity: 48, scalar: 2.4, particleCount, shapes, colors })
            ?.catch(() => {});
    };
    const allShapes = pieceIds.map(id => {
        // One square for each cell, with a thin gap
        const path = getPieceShape(id)
            .flatMap((row, y) => row.map((filled, x) => (filled ? `M${x * 10} ${y * 10}h9v9h-9z` : "")))
            .join("");
        const shape = confettiFn.shapeFromPath({ path });
        burst(perPiece, [shape], [getPieceColor(id)]);
        return shape;
    });
    burst(40, allShapes, ["#ffd700", "#ffe9a8"]);
};

const fireConfetti = async (pieceIds: readonly PieceId[]) => {
    const { default: confetti } = await loadConfetti();
    if (!prefersReducedMotion()) {
        try {
            firePieceConfetti(confetti, pieceIds);
            return;
        }
        catch {
            // A browser without custom shapes gets the plain confetti
        }
    }
    const count = 400;
    const defaults = { origin: { y: 0.7 }, zIndex: 2000, scalar: 1.4 };
    const fire = (particleRatio: number, opts: confetti.Options) => {
        confetti({ ...defaults, ...opts, particleCount: Math.floor(count * particleRatio) })?.catch(() => {});
    };
    fire(0.25, { spread: 26, startVelocity: 55 });
    fire(0.20, { spread: 60 });
    fire(0.35, { spread: 100, decay: 0.91, scalar: 1.1 });
    fire(0.10, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.6 });
    fire(0.10, { spread: 120, startVelocity: 45 });
};

// Post-solve timing: docs/DESIGN.md, Hint Tokens
const STATS_AFTER_LANDING_MS = 250; // stats dialog after the token lands

interface SolveTiming {
    confettiMs: number;
    /** The token flight waits for the board to finish. */
    flightEarliestMs: number;
    /** Earliest stats dialog after a solve that earns no token. */
    statsDelayMs: number;
    /** Stats dialog if a granted token never lands. */
    statsSafetyMs: number;
}

/** The board plays the win sweep and then the finale (`BoardFinale`). */
const FINALE_TIMING: SolveTiming = { confettiMs: 1500, flightEarliestMs: 2600, statsDelayMs: 3000, statsSafetyMs: 4500 };
/** With reduced motion there is no finale, so nothing waits for it. */
const QUIET_TIMING: SolveTiming = { confettiMs: 400, flightEarliestMs: 1050, statsDelayMs: 1500, statsSafetyMs: 3000 };

const solveTiming = (): SolveTiming => (prefersReducedMotion() ? QUIET_TIMING : FINALE_TIMING);

/** The player-facing text for a known hint failure, or "" to fall back to the raw message. */
const hintErrorCopy = (error: unknown): string => {
    if (!(error instanceof HintRequestError)) {
        return "";
    }
    if (error.code !== null) {
        return HINT_TOKEN_COPY.errors[error.code];
    }
    return error.status === 429 ? HINT_TOKEN_COPY.rateLimited : "";
};

/**
 * Hook that encapsulates all game state and handlers.
 * This is the main controller for the game logic, independent of layout.
 */
export function useGameController() {
    const { mode, startPuzzle, setMode, checkedToday, clearStartPuzzle } = useMode();
    const clientMode = CLIENT_MODES[mode];
    const modeDefinition = MODES[mode];

    // Get user authentication state
    const {
        user,
        loading: userLoading,
        addCompletedDate,
        addPlayedDate,
        addStreakDay,
        progress,
        tokenBalance,
        setTokenBalance,
        settings,
        updateSettings,
        adjustTokenBalance,
        savingPaused,
        sentSolves,
        savingNotice,
        showSavingNotice
    } = useUser();

    // What this account has done in the mode of the board
    const { completed: completedDates, played: playedDates } = progress[mode];

    // Get initial state (from session or fresh game)
    const [initial] = useState(() => getInitialGameState(mode, startPuzzle));
    // The start puzzle is used once. A layout that restarts later, on a rotation, opens today's puzzle as it always did.
    useEffect(() => {
        clearStartPuzzle();
    }, [clearStartPuzzle]);

    const {
        gameState,
        pushState,
        updatePresent,
        undo,
        redo,
        clearHistory,
        canUndo,
        canRedo
    } = useGameHistory(initial.state);

    // State for the puzzle solver
    const [isLoading, setIsLoading] = useState(false);
    const [isHintLoading, setIsHintLoading] = useState(false);
    const [hintMessage, setHintMessage] = useState<string | null>(null);
    const [solverError, setSolverError] = useState<string | null>(null);

    // State for invalid drop visual feedback
    const [invalidDropCells, setInvalidDropCells] = useState<InvalidDropCell[]>([]);
    const invalidDropTimeoutRef = useRef<number | null>(null);
    const confettiTimeoutRef = useRef<number | null>(null);

    // Generation counter to discard stale hint responses
    const hintLoadIdRef = useRef(0);

    // Bumped on a date change or reset, so the hint reconcile runs once the new board is committed
    const [hintSyncKey, setHintSyncKey] = useState(0);

    // Always-current read used by async callbacks to avoid stale closures.
    // A useEffectEvent getter is re-read at each call site, so a read placed
    // after an await still sees the latest committed state.
    const getGameState = useEffectEvent(() => gameState);

    // State for tracking dragged piece for preview
    const [draggedPieceId, setDraggedPieceId] = useState<number | null>(null);

    const handleDragEnd = useCallback(() => {
        setDraggedPieceId(null);
    }, []);

    const markTokenIntroSeen = useCallback(() => {
        updateSettings({ tokenIntroSeen: true }).catch(() => {});
    }, [updateSettings]);

    const markHardIntroSeen = useCallback(() => {
        updateSettings({ hardIntroSeen: true }).catch(() => {});
    }, [updateSettings]);

    // Modal state and what follows a solve
    const {
        noteSolve,
        openStatsAfterSolve,
        statsAutoOpenTimeoutRef,
        setIsStatsOpen,
        setIsSolvedNoticeRequested,
        setIsYearCompleteOpen,
        setIsTokenConfirmOpen,
        modals
    } = useGameModals({
        user,
        userLoading,
        completedDates,
        currentDate: gameState.currentDate,
        settings,
        onTokenIntroSeen: markTokenIntroSeen,
        onHardIntroSeen: markHardIntroSeen,
        savingPaused,
        sentSolves,
        isSavingNoticeOpen: savingNotice !== null,
        checkedToday
    });

    // Post-solve: when stats should wait for the token flight, and when the flight may start
    // True while the stats dialog of a first solve waits: for the save answer, then for the token to land
    const statsAfterFlightRef = useRef(false);
    const solvedAtRef = useRef(0);
    const [tokenFlightNotBefore, setTokenFlightNotBefore] = useState(0);

    // (Re)schedules the post-solve stats dialog; a later call replaces an earlier one
    const scheduleStatsOpen = useCallback((delayMs: number) => {
        if (statsAutoOpenTimeoutRef.current !== null) {
            window.clearTimeout(statsAutoOpenTimeoutRef.current);
        }
        statsAutoOpenTimeoutRef.current = window.setTimeout(() => {
            statsAutoOpenTimeoutRef.current = null;
            statsAfterFlightRef.current = false;
            openStatsAfterSolve();
        }, delayMs);
    }, [statsAutoOpenTimeoutRef, openStatsAfterSolve]);

    // Rebuild the latest board around the given hints. History restarts so a hint cannot be undone.
    const adoptHints = useCallback((hintPieces: PieceType[]) => {
        const latest = getGameState();
        const { board, pieces } = applyHintPieces(latest.currentDate, latest.pieces, hintPieces);
        clearHistory({ ...latest, board, pieces, selectedPieceId: null });
    }, [clearHistory]);

    // Adopt the server's hints for a date when the board disagrees with them: a board restored
    // from the session can lag hints used on another device, or lead a server restored from a backup.
    // The Hint button waits meanwhile, since the board's own count may price a free replay as paid.
    const reconcileHints = useCallback(async (date: Puzzle) => {
        if (!user) {
            return;
        }
        const thisHintLoadId = ++hintLoadIdRef.current;
        setIsHintLoading(true);
        try {
            const serverHints = await getHintState(date);
            if (hintLoadIdRef.current !== thisHintLoadId) {
                return; // A date change or reset started a newer load
            }
            const latest = getGameState();
            if (!isSamePuzzle(latest.currentDate, date)) {
                return; // A date change is under way: its own reconcile follows
            }
            if (boardMatchesHints(latest.pieces, serverHints)) {
                return;
            }
            adoptHints(serverHints);
            if (latest.pieces.some(p => p.position !== null && !p.isLocked)) {
                setHintMessage(HINT_TOKEN_COPY.hintsReconciled);
            }
        }
        catch (error) {
            logToServer("error", "Game: Failed to reconcile hints", error);
        }
        finally {
            if (hintLoadIdRef.current === thisHintLoadId) {
                setIsHintLoading(false);
            }
        }
    }, [user, adoptHints]);

    // Helper function to trigger invalid drop feedback
    const triggerInvalidDropFeedback = useCallback((piece: PieceType, position: Position) => {
        // Clear any existing timeout
        if (invalidDropTimeoutRef.current) {
            window.clearTimeout(invalidDropTimeoutRef.current);
        }

        // Calculate which cells the piece would occupy
        const transformedShape = getTransformedShape(piece);
        const cells: InvalidDropCell[] = [];

        for (let y = 0; y < transformedShape.length; y++) {
            for (let x = 0; x < transformedShape[y].length; x++) {
                if (transformedShape[y][x]) {
                    cells.push({
                        x: position.x + x,
                        y: position.y + y
                    });
                }
            }
        }

        setInvalidDropCells(cells);

        // Clear the feedback after animation duration (500ms)
        invalidDropTimeoutRef.current = window.setTimeout(() => {
            setInvalidDropCells([]);
            invalidDropTimeoutRef.current = null;
        }, 500);
    }, []);

    // Check if board is empty (no pieces placed)
    const isBoardEmpty = gameState.pieces.every(piece => piece.position === null);

    // Reset is disabled if no pieces are placed OR if only locked pieces (hints) are placed
    const isResetDisabled = gameState.pieces.every(piece => piece.position === null || piece.isLocked);

    // What the Hint button offers right now (free, token, or why not)
    const hintAvailability = savingPaused ? "paused" : getHintAvailability({
        isLoggedIn: !!user,
        isSolved: gameState.isSolved,
        isDateSolved: completedDates.some(solved => isSamePuzzle(solved, gameState.currentDate)),
        isLoading: isHintLoading,
        pieces: gameState.pieces,
        tokenBalance,
        maxHints: modeDefinition.maxHints
    });

    // Format current date as DD/MM, and add the weekday of a hard puzzle
    const dayAndMonth = `${String(gameState.currentDate.day).padStart(2, "0")}/${String(gameState.currentDate.month + 1).padStart(2, "0")}`;
    const weekday = clientMode.weekdayOf(gameState.currentDate);
    const formattedDate = weekday === null ? dayAndMonth : `${dayAndMonth} ${WEEKDAYS[weekday]}`;

    // === HANDLERS ===

    // Starts a date from scratch, with no undo steps
    const initializeForDate = useCallback((puzzle: Puzzle) => {
        // Immediately clear history with the new game state for instant feedback
        clearHistory(initializePuzzleGame(puzzle));

        // Then restore the hints the user already has for this date
        setHintSyncKey(key => key + 1);

        setSolverError(null);
    }, [clearHistory]);

    const handleDateChange = useCallback((puzzle: Puzzle) => {
        clearSession(mode); // Clear saved session when changing date
        initializeForDate(puzzle);
    }, [initializeForDate, mode]);

    const handleReset = useCallback(() => {
        debugLogger.log("ctrl:handleReset", { date: gameState.currentDate });
        // A solved board restarts with no undo step. Its solve is already recorded, and
        // Undo would put a solved board back, which nothing else in the game can do.
        if (gameState.isSolved) {
            initializeForDate(gameState.currentDate);
            return;
        }

        // Reset is one undo step, so a stray tap cannot cost the player their progress.
        // The hints stay locked: an empty board would differ from the server's hints, and
        // adopting them clears the history, which would erase this undo step at once.
        const newGameState = initializePuzzleGame(gameState.currentDate);
        const hints = gameState.pieces
            .filter(p => p.isLocked && p.position !== null)
            .sort((a, b) => (a.placedSeq ?? 0) - (b.placedSeq ?? 0));
        const { board, pieces } = applyHintPieces(gameState.currentDate, newGameState.pieces, hints);
        pushState({ ...newGameState, board, pieces }, { type: "RESET_BOARD" });

        // A hint the server has and this board lacks still arrives here, and it cannot be undone
        setHintSyncKey(key => key + 1);
        setSolverError(null);
    }, [gameState.currentDate, gameState.isSolved, gameState.pieces, initializeForDate, pushState]);

    const handlePieceSelect = useCallback((pieceId: PieceId) => {
        debugLogger.log("ctrl:handlePieceSelect", { pieceId });
        const piece = gameState.pieces.find(p => p.id === pieceId);
        if (gameState.isSolved || piece?.isLocked) {
            return;
        }

        updatePresent({
            ...gameState,
            selectedPieceId: pieceId
        });
    }, [gameState, updatePresent]);

    // Commits a validated placement and detects a win. Every placement path
    // (drag, tap, keyboard Enter) goes through here, so the puzzle is solved
    // however the last piece arrives.
    const finalizePlacement = useCallback((piece: PieceType, position: Position) => {
        loadConfetti().catch(() => {});
        const { board: newBoard, pieces: newPieces } = updateBoardAndPieces(
            piece,
            position,
            gameState.board,
            gameState.pieces
        );

        // Check if the puzzle is solved BEFORE creating the state
        const solvedPuzzleOnBoard = solvedPuzzle(newPieces, modeOf(gameState.currentDate));
        const solved = !!solvedPuzzleOnBoard && isSamePuzzle(solvedPuzzleOnBoard, gameState.currentDate);
        if (solved) {
            noteSolve(gameState.currentDate);
            if (confettiTimeoutRef.current !== null) {
                window.clearTimeout(confettiTimeoutRef.current);
            }
            confettiTimeoutRef.current = window.setTimeout(() => {
                fireConfetti(modeOf(gameState.currentDate).pieceIds).catch(() => {});
                confettiTimeoutRef.current = null;
            }, solveTiming().confettiMs);
            // Automatically show stats on completion after a short delay. A first
            // solve earns a token: then stats waits for the token flight to land.
            if (user && !savingPaused) {
                const expectsToken = !completedDates.some(done => isSamePuzzle(done, gameState.currentDate));
                statsAfterFlightRef.current = expectsToken;
                setTokenFlightNotBefore(Date.now() + solveTiming().flightEarliestMs);
                solvedAtRef.current = Date.now();
                // A solve that gets sent has no timer yet: a failed save must not end up behind the dialog
                if (!expectsToken) {
                    scheduleStatsOpen(solveTiming().statsDelayMs);
                }
                else if (statsAutoOpenTimeoutRef.current !== null) {
                    window.clearTimeout(statsAutoOpenTimeoutRef.current);
                    statsAutoOpenTimeoutRef.current = null;
                }
            }
        }

        // Create a completely new state object
        const newState: GameState = {
            ...gameState,
            board: newBoard,
            pieces: newPieces,
            selectedPieceId: null,
            isSolved: solved,
            solutionRevealed: false // User solved it manually
        };

        pushState(newState, {
            type: "PLACE_PIECE",
            pieceId: piece.id,
            position
        });
    }, [gameState, pushState, user, savingPaused, completedDates, noteSolve, scheduleStatsOpen]);

    const handleCellClick = useCallback((position: Position) => {
        // Tap-to-place: If a piece is selected, try to place it at this position
        if (!gameState.selectedPieceId || gameState.isSolved) {
            return;
        }

        const piece = gameState.pieces.find(p => p.id === gameState.selectedPieceId);
        if (!piece || piece.position) {
            // Piece not found, or it is already placed on the board.
            // Tapping a board cell while a placed piece is selected is intentionally a no-op:
            // the selection stays unchanged and the user must drag the piece to move it.
            return;
        }

        // Check if placement is valid
        const valid = isValidPlacement(gameState.board, piece, position, true);
        if (!valid) {
            // Trigger visual feedback for invalid placement
            triggerInvalidDropFeedback(piece, position);
            return;
        }

        finalizePlacement(piece, position);
    }, [gameState, finalizePlacement, triggerInvalidDropFeedback]);

    const handlePieceDrop = useCallback((position: Position, dragItem: DragItem) => {
        const { pieceId } = dragItem;
        debugLogger.log("ctrl:handlePieceDrop", { pieceId, position });
        if (gameState.isSolved) {
            return;
        }

        const piece = gameState.pieces.find(p => p.id === pieceId);
        if (!piece) {
            return;
        }

        // If piece is dropped back to the same position, do nothing
        if (piece.position && piece.position.x === position.x && piece.position.y === position.y) {
            updatePresent({
                ...gameState,
                selectedPieceId: null
            });
            return;
        }

        const valid = isValidPlacement(gameState.board, piece, position, true);
        if (!valid) {
            // Trigger visual feedback for invalid drop
            triggerInvalidDropFeedback(piece, position);
            return;
        }

        finalizePlacement(piece, position);
    }, [gameState, updatePresent, triggerInvalidDropFeedback, finalizePlacement]);

    const handlePieceReturnToPile = useCallback((pieceId: PieceId) => {
        debugLogger.log("ctrl:handlePieceReturnToPile", { pieceId });
        const piece = gameState.pieces.find(p => p.id === pieceId);
        if (gameState.isSolved || !piece?.position || piece.isLocked) {
            return;
        }

        const { board: newBoard, pieces: newPieces } = updateBoardAndPieces(
            piece,
            null, // Setting position to null returns it to the pile
            gameState.board,
            gameState.pieces
        );

        const newState = {
            ...gameState,
            board: newBoard,
            pieces: newPieces,
            selectedPieceId: null
        };

        pushState(newState, {
            type: "REMOVE_PIECE",
            pieceId
        });
    }, [gameState, pushState]);

    const handlePileDropZoneDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
    }, []);

    const handlePileDropZoneDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const data = e.dataTransfer.getData("text/plain");
        try {
            if (!data) {
                throw new Error("No data found in dataTransfer");
            }
            const parsed: unknown = JSON.parse(data);
            if (!isDragItem(parsed)) {
                throw new Error("Invalid drag payload");
            }
            handlePieceReturnToPile(parsed.pieceId);
        }
        catch (err) {
            logToServer("error", "Game: Failed to handle pile drop", err);
        }
    }, [handlePieceReturnToPile]);

    const handleSolve = useCallback(async () => {
        debugLogger.log("ctrl:handleSolve", { date: gameState.currentDate });
        if (gameState.isSolved || isLoading) {
            return;
        }

        // Reset any previous errors
        setSolverError(null);
        setIsLoading(true);

        try {
            // Call the server to get the solution using the playing date
            const solutionPieces = await getSolution(gameState.currentDate);

            // Mark all pieces as locked when showing solution
            const lockedPieces = solutionPieces.map(piece => ({
                ...piece,
                isLocked: true
            }));

            const solvedState = {
                ...rebuildGameState(lockedPieces, gameState.currentDate, true),
                solutionRevealed: true // Mark that solution was revealed, not solved by user
            };

            // Clear history to prevent undoing the solution (like hint)
            clearHistory(solvedState);

        }
        catch (error) {
            // Handle any errors
            const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
            logToServer("error", `Game: Solution failed: ${errorMessage}`, error);
            setSolverError(errorMessage);
        }
        finally {
            setIsLoading(false);
        }
    }, [gameState, isLoading, clearHistory]);

    // Ask the server for the next hint. The server decides the cost and the pieces.
    const requestNextHint = useCallback(async () => {
        const requested = getGameState();
        const hintNumber = countHintPieces(requested.pieces) + 1;

        setHintMessage(null);
        setIsHintLoading(true);

        try {
            const { pieces: hintPieces, tokenBalance: newBalance } = await getHint(requested.currentDate, hintNumber);
            setTokenBalance(newBalance);

            const latest = getGameState();
            if (!isSamePuzzle(latest.currentDate, requested.currentDate)) {
                return; // The user switched dates while the request ran
            }
            adoptHints(hintPieces);
        }
        catch (error) {
            if (error instanceof HintRequestError && error.tokenBalance !== null) {
                setTokenBalance(error.tokenBalance);
            }
            if (error instanceof HintRequestError && error.code === "STALE_HINT_NUMBER") {
                // The board and the server disagree on the hints used (another tab or device, or
                // server data restored from a backup): adopt the server's hints, which may be none
                try {
                    const serverHints = await getHintState(requested.currentDate);
                    const latest = getGameState();
                    if (!isSamePuzzle(latest.currentDate, requested.currentDate)) {
                        return; // The user switched dates while the request ran
                    }
                    adoptHints(serverHints);
                }
                catch (reloadError) {
                    logToServer("error", "Game: Failed to reload hints", reloadError);
                }
                return;
            }
            if (error instanceof HintRequestError && error.code === "ALREADY_SOLVED") {
                // This device did not know: record it so the button stops offering paid hints
                addCompletedDate(requested.currentDate);
            }
            const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
            logToServer("error", `Game: Hint failed: ${errorMessage}`, error);
            setHintMessage(hintErrorCopy(error) || errorMessage);
        }
        finally {
            setIsHintLoading(false);
        }
    }, [adoptHints, setTokenBalance, addCompletedDate]);

    const clearHintMessage = useCallback(() => setHintMessage(null), []);

    const handleHint = useCallback(async () => {
        debugLogger.log("ctrl:handleHint", { date: gameState.currentDate, hintAvailability });
        if (hintAvailability === "token" && !settings.skipTokenConfirm) {
            setIsTokenConfirmOpen(true);
            return;
        }
        if (hintAvailability === "free" || hintAvailability === "token") {
            await requestNextHint();
        }
    }, [gameState.currentDate, hintAvailability, settings.skipTokenConfirm, setIsTokenConfirmOpen, requestNextHint]);

    const handleConfirmTokenHint = useCallback(async (dontAskAgain: boolean) => {
        setIsTokenConfirmOpen(false);
        if (dontAskAgain) {
            updateSettings({ skipTokenConfirm: true }).catch(() => {});
        }
        await requestNextHint();
    }, [setIsTokenConfirmOpen, updateSettings, requestNextHint]);

    // Per-piece control handlers
    const rotatePiece = useCallback((pieceId: PieceId, direction: "cw" | "ccw") => {
        const piece = gameState.pieces.find(p => p.id === pieceId);
        if (gameState.isSolved || !piece || piece.isLocked) {
            return;
        }
        const newPieces = [...gameState.pieces];
        const pieceIndex = newPieces.findIndex(p => p.id === pieceId);

        // When exactly one flip is active, we must invert the rotation step
        // to maintain a consistent visual rotation direction.
        const isFlipped = piece.isFlippedH !== piece.isFlippedV;
        const rotationStep = direction === "cw"
            ? (isFlipped ? -90 : 90)
            : (isFlipped ? 90 : -90);
        const newRotation = ((piece.rotation + rotationStep + 360) % 360) as 0 | 90 | 180 | 270;

        newPieces[pieceIndex] = { ...piece, rotation: newRotation };
        pushState({ ...gameState, pieces: newPieces }, { type: "ROTATE_PIECE", pieceId });
    }, [gameState, pushState]);

    const handleRotatePiece = useCallback((pieceId: PieceId) => rotatePiece(pieceId, "cw"), [rotatePiece]);
    const handleRotateCCWPiece = useCallback((pieceId: PieceId) => rotatePiece(pieceId, "ccw"), [rotatePiece]);

    const flipPiece = useCallback((pieceId: PieceId, axis: "H" | "V") => {
        const piece = gameState.pieces.find(p => p.id === pieceId);
        if (gameState.isSolved || !piece || piece.isLocked) {
            return;
        }
        const newPieces = [...gameState.pieces];
        const pieceIndex = newPieces.findIndex(p => p.id === pieceId);
        if (axis === "H") {
            newPieces[pieceIndex] = { ...piece, isFlippedH: !piece.isFlippedH };
            pushState({ ...gameState, pieces: newPieces }, { type: "FLIP_PIECE_H", pieceId });
        }
        else {
            newPieces[pieceIndex] = { ...piece, isFlippedV: !piece.isFlippedV };
            pushState({ ...gameState, pieces: newPieces }, { type: "FLIP_PIECE_V", pieceId });
        }
    }, [gameState, pushState]);

    const handleFlipHPiece = useCallback((pieceId: PieceId) => flipPiece(pieceId, "H"), [flipPiece]);
    const handleFlipVPiece = useCallback((pieceId: PieceId) => flipPiece(pieceId, "V"), [flipPiece]);

    const handleGlobalDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();

        // Check if the drop target is the board or a cell within the board
        const boardElement = document.querySelector("[data-testid=\"board\"]");
        if (boardElement && boardElement.contains(e.target as Node)) {
            // Drop is inside the board area, ignore here
            return;
        }

        const data = e.dataTransfer.getData("text/plain");
        try {
            if (!data) {
                return;
            }
            const parsed: unknown = JSON.parse(data);
            if (!isDragItem(parsed)) {
                throw new Error("Invalid drag payload");
            }
            handlePieceReturnToPile(parsed.pieceId);
        }
        catch {
            // Ignore errors from non-game drag events
        }
    }, [handlePieceReturnToPile]);

    const handleGlobalDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
    }, []);

    const handlePlayNext = useCallback((puzzle: Puzzle) => {
        setIsStatsOpen(false);
        setIsSolvedNoticeRequested(false);
        handleDateChange(puzzle);
    }, [handleDateChange, setIsStatsOpen, setIsSolvedNoticeRequested]);

    // The solved notice offers today's puzzle of the other mode, until it is solved as well
    const otherModeToday = clientMode.offersMode
        ? puzzleOfDate(clientMode.offersMode, new Date())
        : null;
    const offeredPuzzle = otherModeToday && !progress[otherModeToday.mode].completed.some(done => isSamePuzzle(done, otherModeToday))
        ? otherModeToday
        : null;
    const handlePlayOtherMode = useCallback((puzzle: Puzzle) => {
        setIsSolvedNoticeRequested(false);
        setMode(puzzle.mode, puzzle);
    }, [setIsSolvedNoticeRequested, setMode]);

    // "Try Hard" in the announcement. Closing it first marks it seen, before the switch restarts the layout.
    const closeHardIntro = modals.hardIntro.close;
    const handleTryOtherMode = useCallback(() => {
        closeHardIntro();
        if (clientMode.offersMode) {
            setMode(clientMode.offersMode, puzzleForSwitch(clientMode.offersMode, gameState.currentDate, new Date()));
        }
    }, [closeHardIntro, clientMode.offersMode, gameState.currentDate, setMode]);

    // Offered once every date is solved: there is no "next" puzzle to suggest,
    // so any date other than the current one will do.
    const handlePlayRandomDate = useCallback(() => {
        setIsYearCompleteOpen(false);
        handleDateChange(clientMode.puzzleOnDate(getRandomPuzzleDate(gameState.currentDate), new Date()));
    }, [handleDateChange, setIsYearCompleteOpen, gameState.currentDate, clientMode]);

    // === SUB-HOOKS (side effects only) ===

    // Reconcile the board restored on mount, again when the user logs in, and after
    // each date change or reset (hintSyncKey). Running after commit means
    // getGameState already holds the board that the fetched hints are for.
    useEffect(() => {
        const { currentDate, isSolved } = getGameState();
        if (!userLoading && !isSolved && !savingPaused) {
            reconcileHints(currentDate).catch(() => {});
        }
    }, [userLoading, reconcileHints, hintSyncKey, savingPaused]);

    // Earned tokens count in the balance from the grant on. The shown balance holds
    // them back until their flight lands. If this layout remounts mid-flight (a
    // rotation), the pending count resets and the shown balance is simply right.
    const [pendingTokenFlights, setPendingTokenFlights] = useState(0);
    const shownTokenBalance = Math.max(tokenBalance - pendingTokenFlights, 0);

    const landTokenFlight = useCallback(() => {
        setPendingTokenFlights(n => Math.max(n - 1, 0));
        if (statsAfterFlightRef.current) {
            statsAfterFlightRef.current = false;
            scheduleStatsOpen(STATS_AFTER_LANDING_MS);
        }
    }, [scheduleStatsOpen]);

    const handleTokenGranted = useCallback(() => {
        adjustTokenBalance(1);
        setPendingTokenFlights(n => n + 1);
        if (statsAfterFlightRef.current) {
            // The landing opens stats; this only covers a flight that never lands
            scheduleStatsOpen(solveTiming().statsSafetyMs);
        }
    }, [adjustTokenBalance, scheduleStatsOpen]);

    // A solve that the server does not have: no stats, only the reason
    const dropStatsFor = useCallback((notice: "solved-paused" | "signin-needed") => {
        if (statsAutoOpenTimeoutRef.current !== null) {
            window.clearTimeout(statsAutoOpenTimeoutRef.current);
            statsAutoOpenTimeoutRef.current = null;
        }
        statsAfterFlightRef.current = false;
        showSavingNotice(notice);
    }, [statsAutoOpenTimeoutRef, showSavingNotice]);

    const handleSolveDeferred = useCallback(() => dropStatsFor("solved-paused"), [dropStatsFor]);
    const handleSignInNeeded = useCallback(() => dropStatsFor("signin-needed"), [dropStatsFor]);

    const handleSolveWithoutToken = useCallback(() => {
        // A restored board is also sent, and no stats are owed for it
        if (!statsAfterFlightRef.current) {
            return;
        }
        statsAfterFlightRef.current = false;
        scheduleStatsOpen(Math.max(solvedAtRef.current + solveTiming().statsDelayMs - Date.now(), 0));
    }, [scheduleStatsOpen]);

    // The paused notice replaces a hint error that the outage caused, and takes the same place on screen
    useEffect(() => {
        if (savingPaused) {
            setHintMessage(null);
        }
    }, [savingPaused]);

    useServerSync({
        user,
        userLoading,
        gameState,
        playedDates,
        completedDates,
        addPlayedDate,
        addCompletedDate,
        addStreakDay,
        onTokenGranted: handleTokenGranted,
        savingPaused,
        onSolveDeferred: handleSolveDeferred,
        onSolveWithoutToken: handleSolveWithoutToken,
        onSignInNeeded: handleSignInNeeded
    });

    // A board that stops being solved before the confetti starts takes the confetti with it
    useEffect(() => {
        if (!gameState.isSolved && confettiTimeoutRef.current !== null) {
            window.clearTimeout(confettiTimeoutRef.current);
            confettiTimeoutRef.current = null;
        }
    }, [gameState.isSolved]);

    useEffect(() => () => {
        if (confettiTimeoutRef.current !== null) {
            window.clearTimeout(confettiTimeoutRef.current);
        }
        if (invalidDropTimeoutRef.current !== null) {
            window.clearTimeout(invalidDropTimeoutRef.current);
        }
    }, []);

    useSessionPersistence({ gameState });

    // Only accept keyboard shortcuts that target a pool piece — placed pieces
    // can't be rotated/flipped in place, and Esc-clear applies only to a
    // pending selection.
    const selectablePieceId = (() => {
        if (gameState.selectedPieceId == null) {
            return null;
        }
        const piece = gameState.pieces.find(p => p.id === gameState.selectedPieceId);
        return piece && !piece.position && !piece.isLocked ? piece.id : null;
    })();

    const handleClearSelection = useCallback(() => {
        if (gameState.selectedPieceId == null) {
            return;
        }
        updatePresent({ ...gameState, selectedPieceId: null });
    }, [gameState, updatePresent]);

    useKeyboardShortcuts({
        canUndo,
        canRedo,
        undo,
        redo,
        selectablePieceId,
        onRotateCW: handleRotatePiece,
        onRotateCCW: handleRotateCCWPiece,
        onFlipH: handleFlipHPiece,
        onFlipV: handleFlipVPiece,
        onClearSelection: handleClearSelection
    });

    // Update document title when date changes
    useEffect(() => {
        document.title = `Calendar Puzzle - ${formattedDate}`;
    }, [formattedDate]);

    // Return all state and handlers
    return {
        // The mode of this game: what the board has, and which screens the mode offers
        modeDefinition,
        modeConfig: clientMode,
        goalSentence: clientMode.goalSentence,

        // User state
        user,
        userLoading,
        savingPaused,

        // Game state
        gameState,
        isLoading,
        isHintLoading,
        hintAvailability,
        // What the UI shows: excludes tokens still in flight
        tokenBalance: shownTokenBalance,
        completedDates,
        // Solves of both modes: the token balance counts both
        solvedCount: progress.normal.completed.length + progress.hard.completed.length,
        solverError,
        invalidDropCells,
        draggedPieceId,
        isBoardEmpty,
        isResetDisabled,
        formattedDate,

        // History
        canUndo,
        canRedo,
        undo,
        redo,

        // Modal state
        modals,

        // Drag state
        setDraggedPieceId,
        handleDragEnd,

        // Game handlers
        handleDateChange,
        handlePlayNext,
        handlePlayRandomDate,
        offeredPuzzle,
        handlePlayOtherMode,
        handleTryOtherMode,
        handleReset,
        handlePieceSelect,
        handleCellClick,
        handlePieceDrop,
        handlePieceReturnToPile,
        handleSolve,
        handleHint,
        handleConfirmTokenHint,
        pendingTokenFlights,
        landTokenFlight,
        tokenFlightNotBefore,
        hintMessage,
        clearHintMessage,

        // Per-piece handlers
        handleRotatePiece,
        handleRotateCCWPiece,
        handleFlipHPiece,
        handleFlipVPiece,

        // Pile drop zone handlers
        handlePileDropZoneDragOver,
        handlePileDropZoneDrop,

        // Global drag handlers
        handleGlobalDrop,
        handleGlobalDragOver,

        // Progress bar: pieces on the board, in placement order
        placementOrder: getPlacementOrder(gameState.pieces)
    };
}

export type GameController = ReturnType<typeof useGameController>;
