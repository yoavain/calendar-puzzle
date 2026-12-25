/**
 * @jest-environment jsdom
 */
import React from "react";
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import confetti from "canvas-confetti";
import { useGameController } from "../../src/client/layouts/common/useGameController";
import { MockUserProvider } from "../../src/client/storybook/MockUserProvider";
import { ModeProvider, useMode } from "../../src/client/modes/ModeContext";
import { findFirstSolution } from "../../src/common/solver/firstSolution";
import { HARD_MODE } from "../../src/common/modes/hard";
import { MODES } from "../../src/common/modes/index";
import { getPieceShape } from "../../src/common/pieceData";
import { getPieceColor } from "../../src/client/utils/pieceColors";
import type { Piece } from "../../src/common/types";
import solution0101 from "../common/resources/01-01.json";
import { getHint, getHintState, HintRequestError, recordCompletion, recordStart } from "../../src/client/service/puzzleService";
import type { UserSettings } from "../../src/common/restTypes";
import { HINT_TOKEN_COPY } from "../../src/client/copy/hintTokenCopy";
import { logToServer } from "../../src/client/service/logService";

jest.mock("canvas-confetti", () => jest.fn(() => Promise.resolve()));
jest.mock("../../src/client/service/logService", () => ({ logToServer: jest.fn() }));
jest.mock("../../src/client/service/puzzleService", () => {
    const actual = jest.requireActual("../../src/client/service/puzzleService");
    return {
        ...actual,
        getHint: jest.fn(),
        getHintState: jest.fn(),
        recordStart: jest.fn(),
        recordCompletion: jest.fn()
    };
});

const SESSION_KEY = "calendar-puzzle-session";
const solvedPieces = solution0101.pieces as Piece[];
const lastPiece = solvedPieces[solvedPieces.length - 1];

/** The game needs a mode, and the mode needs no user. The tests play the normal mode. */
const withModeProvider = (props: React.ComponentProps<typeof MockUserProvider>) =>
    React.createElement(ModeProvider, { initialMode: "normal", children: React.createElement(MockUserProvider, props) });

const wrapper = ({ children }: { children: ReactNode }) => withModeProvider({ children });

/** Start on Jan 1 with every piece placed as in the solution except the last one. */
const renderWithOnePieceLeft = () => {
    const pieces = solvedPieces.map(p => (p.id === lastPiece.id ? { ...p, position: null } : p));
    localStorage.setItem(SESSION_KEY, JSON.stringify({ date: { month: 0, day: 1 }, pieces, isSolved: false }));
    return renderHook(() => useGameController(), { wrapper });
};

describe("useGameController solve detection", () => {
    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 0, 1, 12) });
        localStorage.clear();
        (confetti as unknown as jest.Mock).mockClear();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("solves the puzzle when the last piece is placed by drag", () => {
        const { result } = renderWithOnePieceLeft();

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));

        expect(result.current.gameState.isSolved).toBe(true);
    });

    it("solves the puzzle when the last piece is placed by tap or keyboard (cell click)", () => {
        const { result } = renderWithOnePieceLeft();

        act(() => result.current.handlePieceSelect(lastPiece.id));
        act(() => result.current.handleCellClick(lastPiece.position!));

        expect(result.current.gameState.pieces.find(p => p.id === lastPiece.id)?.position).toEqual(lastPiece.position);
        expect(result.current.gameState.isSolved).toBe(true);
        expect(result.current.gameState.solutionRevealed).toBe(false);
    });

    it("throws the plain confetti when the library has no custom shapes", async () => {
        const { result } = renderWithOnePieceLeft();

        act(() => result.current.handlePieceSelect(lastPiece.id));
        act(() => result.current.handleCellClick(lastPiece.position!));
        // The confetti library loads on demand, so the call lands after the dynamic import settles.
        await act(async () => {
            jest.advanceTimersByTime(1500);
        });

        expect(confetti).toHaveBeenCalled();
    });
});

describe("useGameController solve confetti", () => {
    const confettiMock = confetti as unknown as jest.Mock & { shapeFromPath?: jest.Mock };
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 0, 1, 12) });
        localStorage.clear();
        confettiMock.mockClear();
        confettiMock.shapeFromPath = jest.fn(({ path }: { path: string }) => ({ path }));
    });

    afterEach(() => {
        jest.useRealTimers();
        window.matchMedia = originalMatchMedia;
        delete confettiMock.shapeFromPath;
    });

    const solve = () => {
        const rendered = renderWithOnePieceLeft();
        act(() => rendered.result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        return rendered;
    };

    const wait = (ms: number) => act(async () => {
        jest.advanceTimersByTime(ms);
    });

    const bursts = () => confettiMock.mock.calls.map(([options]) => options);

    it("throws each piece in its own shape and colour, and a share of gold", async () => {
        solve();
        await wait(1500);

        const pieceIds = MODES.normal.pieceIds;
        const pieceBursts = bursts().slice(0, -1);
        const gold = bursts()[bursts().length - 1];
        expect(pieceBursts.map(burst => burst.colors)).toEqual(pieceIds.map(id => [getPieceColor(id)]));
        // One square of the shape for each cell of the piece
        expect(pieceBursts.map(burst => burst.shapes[0].path.split("M").length - 1))
            .toEqual(pieceIds.map(id => getPieceShape(id).flat().filter(Boolean).length));
        expect(gold.shapes).toHaveLength(pieceIds.length);
        expect(gold.colors).toContain("#ffd700");
    });

    it("throws the plain confetti, and sooner, with reduced motion", async () => {
        window.matchMedia = ((query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener: jest.fn(), removeEventListener: jest.fn() })) as unknown as typeof window.matchMedia;

        solve();
        await wait(400);

        expect(bursts().length).toBeGreaterThan(0);
        expect(bursts().filter(burst => burst.shapes)).toEqual([]);
    });

    it("throws nothing when the board is reset before the confetti starts", async () => {
        const { result } = solve();

        act(() => result.current.handleReset());
        await wait(1500);

        expect(confetti).not.toHaveBeenCalled();
    });
});

describe("useGameController hint tokens", () => {
    const user = { id: "u1", isAdmin: false };
    const mockGetHint = getHint as jest.Mock;
    const mockGetHintState = getHintState as jest.Mock;
    let setTokenBalance: jest.Mock;
    let updateSettings: jest.Mock;
    let addCompletedDate: jest.Mock;

    interface SavedBoard {
        /** Hint pieces on the saved Jan 1 board, locked */
        hints?: number;
        /** Pieces the user placed after the hints */
        userPieces?: number;
        isSolved?: boolean;
    }

    /** Save a Jan 1 board as the session, the way the page restores it on load. */
    const saveSession = ({ hints = 0, userPieces = 0, isSolved = false }: SavedBoard) => {
        const placedCount = hints + userPieces;
        if (placedCount === 0) {
            return;
        }
        const pieces = solvedPieces.map((p, i) => {
            if (i < hints) {
                return { ...p, isLocked: true };
            }
            return i < placedCount ? p : { ...p, position: null };
        });
        localStorage.setItem(SESSION_KEY, JSON.stringify({ date: { month: 0, day: 1 }, pieces, isSolved }));
    };

    /**
     * Render signed in on a saved board. `serverHints` answers the load-time hint fetch
     * (an Error rejects it); it defaults to the board's own hints.
     */
    const renderSignedIn = async (options: SavedBoard & {
        tokenBalance: number;
        settings?: UserSettings;
        serverHints?: Piece[] | Error | Promise<Piece[]>;
    }) => {
        saveSession(options);
        const serverHints = options.serverHints ?? solvedPieces.slice(0, options.hints ?? 0);
        if (serverHints instanceof Error) {
            mockGetHintState.mockRejectedValueOnce(serverHints);
        }
        else if (serverHints instanceof Promise) {
            mockGetHintState.mockReturnValueOnce(serverHints);
        }
        else if (serverHints.length > 0 || options.serverHints) {
            mockGetHintState.mockResolvedValueOnce(serverHints);
        }
        const signedInWrapper = ({ children }: { children: ReactNode }) =>
            withModeProvider({
                user,
                tokenBalance: options.tokenBalance,
                settings: options.settings ?? {},
                setTokenBalance,
                updateSettings,
                addCompletedDate,
                children
            });
        const rendered = renderHook(() => useGameController(), { wrapper: signedInWrapper });
        await act(async () => {}); // let the load-time hint fetch settle
        return rendered;
    };

    const lockedIds = (pieces: Piece[]) => pieces.filter(p => p.isLocked && p.position).map(p => p.id);
    const userPieceIds = (pieces: Piece[]) => pieces.filter(p => !p.isLocked && p.position).map(p => p.id);

    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 0, 1, 12) });
        localStorage.clear();
        setTokenBalance = jest.fn();
        updateSettings = jest.fn().mockResolvedValue(undefined);
        addCompletedDate = jest.fn();
        mockGetHint.mockReset();
        mockGetHintState.mockReset().mockResolvedValue([]);
        (recordStart as jest.Mock).mockResolvedValue("saved");
        (recordCompletion as jest.Mock).mockResolvedValue({ outcome: "saved", tokenGranted: false });
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("asks for hint #1 on an empty board and locks it", async () => {
        mockGetHint.mockResolvedValue({ pieces: [solvedPieces[0]], tokenBalance: 0 });
        const { result } = await renderSignedIn({ tokenBalance: 0 });
        expect(result.current.hintAvailability).toBe("free");

        await act(async () => {
            await result.current.handleHint();
        });

        expect(mockGetHint).toHaveBeenCalledWith({ mode: "normal", month: 0, day: 1 }, 1);
        expect(lockedIds(result.current.gameState.pieces)).toEqual([solvedPieces[0].id]);
        expect(setTokenBalance).toHaveBeenCalledWith(0);
    });

    it("opens the confirm dialog for a token hint instead of calling the server", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 1, hints: 1 });
        expect(result.current.hintAvailability).toBe("token");

        await act(async () => {
            await result.current.handleHint();
        });

        expect(result.current.modals.tokenConfirm.isOpen).toBe(true);
        expect(mockGetHint).not.toHaveBeenCalled();
    });

    it("confirm with don't-ask-again saves the setting and requests hint #2", async () => {
        mockGetHint.mockResolvedValue({ pieces: [solvedPieces[0], solvedPieces[1]], tokenBalance: 0 });
        const { result } = await renderSignedIn({ tokenBalance: 1, hints: 1 });

        await act(async () => {
            await result.current.handleConfirmTokenHint(true);
        });

        expect(updateSettings).toHaveBeenCalledWith({ skipTokenConfirm: true });
        expect(mockGetHint).toHaveBeenCalledWith({ mode: "normal", month: 0, day: 1 }, 2);
        expect(result.current.modals.tokenConfirm.isOpen).toBe(false);
        expect(lockedIds(result.current.gameState.pieces)).toEqual([solvedPieces[0].id, solvedPieces[1].id]);
        expect(setTokenBalance).toHaveBeenCalledWith(0);
    });

    it("skips the dialog when skipTokenConfirm is set", async () => {
        mockGetHint.mockResolvedValue({ pieces: [solvedPieces[0], solvedPieces[1]], tokenBalance: 2 });
        const { result } = await renderSignedIn({ tokenBalance: 3, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(result.current.modals.tokenConfirm.isOpen).toBe(false);
        expect(mockGetHint).toHaveBeenCalledWith({ mode: "normal", month: 0, day: 1 }, 2);
    });

    it("does nothing with no tokens left", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1 });
        expect(result.current.hintAvailability).toBe("no-tokens");

        await act(async () => {
            await result.current.handleHint();
        });

        expect(mockGetHint).not.toHaveBeenCalled();
        expect(result.current.modals.tokenConfirm.isOpen).toBe(false);
    });

    it("NO_TOKENS: takes the balance from the error and shows the toast message", async () => {
        mockGetHint.mockRejectedValue(new HintRequestError("No hint tokens left.", "NO_TOKENS", 0));
        const { result } = await renderSignedIn({ tokenBalance: 1, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(setTokenBalance).toHaveBeenCalledWith(0);
        expect(result.current.hintMessage).toBe(HINT_TOKEN_COPY.errors.NO_TOKENS);
        expect(result.current.solverError).toBeNull();
        expect(lockedIds(result.current.gameState.pieces)).toEqual([solvedPieces[0].id]);
    });

    it("rate limited: shows the friendly message, not the raw server text", async () => {
        mockGetHint.mockRejectedValue(new HintRequestError("Too Many Requests", null, null, 429));
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(result.current.hintMessage).toBe(HINT_TOKEN_COPY.rateLimited);
    });

    it("ALREADY_SOLVED: records the date as solved so the button stops offering paid hints", async () => {
        mockGetHint.mockRejectedValue(new HintRequestError("This date is already solved.", "ALREADY_SOLVED", 2));
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(addCompletedDate).toHaveBeenCalledWith({ mode: "normal", month: 0, day: 1 });
        expect(result.current.hintMessage).toBe(HINT_TOKEN_COPY.errors.ALREADY_SOLVED);
    });

    it("restored board behind the server: adopts the server's hints on load", async () => {
        // Hints #2 and #3 were used on another device; this device restores a board with hint #1
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, serverHints: solvedPieces.slice(0, 3) });

        expect(mockGetHintState).toHaveBeenCalledWith({ mode: "normal", month: 0, day: 1 });
        expect(lockedIds(result.current.gameState.pieces)).toEqual(solvedPieces.slice(0, 3).map(p => p.id));
        expect(result.current.hintMessage).toBeNull(); // no user pieces were cleared
        expect(result.current.canUndo).toBe(false); // the adopted hints cannot be undone
    });

    it("restored board behind the server: the Hint button waits for the hint fetch", async () => {
        let resolveLoad: (pieces: Piece[]) => void = () => {};
        const serverHints = new Promise<Piece[]>(resolve => {
            resolveLoad = resolve;
        });
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, serverHints });

        // Hint #2 would look paid, but the server replays it for free
        expect(result.current.hintAvailability).toBe("loading");

        await act(async () => {
            resolveLoad(solvedPieces.slice(0, 3));
            await serverHints;
        });

        expect(lockedIds(result.current.gameState.pieces)).toHaveLength(3);
        expect(result.current.hintAvailability).toBe("token"); // hint #4 does cost a token
    });

    it("restored board, user acts during the hint fetch: still adopts the server's hints", async () => {
        let resolveLoad: (pieces: Piece[]) => void = () => {};
        const serverHints = new Promise<Piece[]>(resolve => {
            resolveLoad = resolve;
        });
        const poolPiece = solvedPieces[5];
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, serverHints });

        act(() => result.current.handlePieceSelect(poolPiece.id));
        await act(async () => {
            resolveLoad(solvedPieces.slice(0, 3));
            await serverHints;
        });

        expect(lockedIds(result.current.gameState.pieces)).toEqual(solvedPieces.slice(0, 3).map(p => p.id));
        expect(result.current.gameState.selectedPieceId).toBeNull();
    });

    it("date change: fetches the new date's hints once", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1 });
        mockGetHintState.mockClear();

        await act(async () => {
            result.current.handleDateChange({ mode: "normal", month: 0, day: 2 });
        });

        expect(mockGetHintState.mock.calls).toEqual([[{ mode: "normal", month: 0, day: 2 }]]);
    });

    it("date change: restores the hints the user has for the new date", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0 });
        mockGetHintState.mockResolvedValueOnce([solvedPieces[0]]);

        await act(async () => {
            result.current.handleDateChange({ mode: "normal", month: 0, day: 2 });
        });

        expect(result.current.gameState.currentDate).toEqual({ mode: "normal", month: 0, day: 2 });
        expect(lockedIds(result.current.gameState.pieces)).toEqual([solvedPieces[0].id]);
    });

    it("reset: Undo brings back the user's pieces, and the hints stay locked", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, userPieces: 2 });
        const hintIds = [solvedPieces[0].id];
        const userIds = [solvedPieces[1].id, solvedPieces[2].id];
        expect(userPieceIds(result.current.gameState.pieces)).toEqual(userIds);
        mockGetHintState.mockResolvedValueOnce([solvedPieces[0]]);

        await act(async () => {
            result.current.handleReset();
        });
        expect(lockedIds(result.current.gameState.pieces)).toEqual(hintIds);
        expect(userPieceIds(result.current.gameState.pieces)).toEqual([]);
        expect(result.current.canUndo).toBe(true);

        await act(async () => {
            result.current.undo();
        });
        expect(lockedIds(result.current.gameState.pieces)).toEqual(hintIds);
        expect(userPieceIds(result.current.gameState.pieces)).toEqual(userIds);
        expect(result.current.canRedo).toBe(true);

        await act(async () => {
            result.current.redo();
        });
        expect(lockedIds(result.current.gameState.pieces)).toEqual(hintIds);
        expect(userPieceIds(result.current.gameState.pieces)).toEqual([]);
    });

    it("reset: Undo also brings back the orientation of the pieces still in the pile", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, userPieces: 2 });
        const pileId = solvedPieces[solvedPieces.length - 1].id;
        const rotationOf = () => result.current.gameState.pieces.find(p => p.id === pileId)?.rotation;
        await act(async () => {
            result.current.handleRotatePiece(pileId);
        });
        const rotated = rotationOf();

        await act(async () => {
            result.current.handleReset();
        });
        expect(rotationOf()).toBe(0);

        await act(async () => {
            result.current.undo();
        });
        expect(rotationOf()).toBe(rotated);
    });

    it("reset: a hint from the server still cannot be undone", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, userPieces: 2 });
        mockGetHintState.mockResolvedValueOnce(solvedPieces.slice(0, 2));

        await act(async () => {
            result.current.handleReset();
        });

        expect(lockedIds(result.current.gameState.pieces)).toEqual(solvedPieces.slice(0, 2).map(p => p.id));
        expect(result.current.canUndo).toBe(false);
        expect(result.current.hintMessage).toBeNull(); // the user asked for the reset
    });

    it("reset: a solved board has no undo step, so a solve is not replayed", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, userPieces: solvedPieces.length, isSolved: true });

        await act(async () => {
            result.current.handleReset();
        });

        expect(result.current.gameState.isSolved).toBe(false);
        expect(userPieceIds(result.current.gameState.pieces)).toEqual([]);
        expect(result.current.canUndo).toBe(false);
    });

    it("date change: leaves no undo step", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, userPieces: 2 });
        await act(async () => {
            result.current.handleReset();
        });
        expect(result.current.canUndo).toBe(true);

        await act(async () => {
            result.current.handleDateChange({ mode: "normal", month: 0, day: 2 });
        });

        expect(result.current.canUndo).toBe(false);
    });

    it("restored board behind the server with the user's pieces: clears them and says so", async () => {
        // Pieces 1 and 2 are the user's; the server's hint #2 is piece 3
        const serverHints = [solvedPieces[0], solvedPieces[3]];
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, userPieces: 2, serverHints });

        const placedIds = result.current.gameState.pieces.filter(p => p.position).map(p => p.id);
        expect(placedIds).toEqual(serverHints.map(p => p.id));
        expect(lockedIds(result.current.gameState.pieces)).toEqual(serverHints.map(p => p.id));
        expect(result.current.hintMessage).toBe(HINT_TOKEN_COPY.hintsReconciled);
    });

    it("restored board matching the server: keeps the user's pieces on load", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, userPieces: 2 });

        const placedIds = result.current.gameState.pieces.filter(p => p.position).map(p => p.id);
        expect(placedIds).toEqual(solvedPieces.slice(0, 3).map(p => p.id));
        expect(lockedIds(result.current.gameState.pieces)).toEqual([solvedPieces[0].id]);
        expect(result.current.hintMessage).toBeNull();
    });

    it("restored solved board: does not fetch the server's hints", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, userPieces: solvedPieces.length, isSolved: true });

        expect(mockGetHintState).not.toHaveBeenCalled();
        expect(result.current.gameState.isSolved).toBe(true);
    });

    it("restored board, signed out: does not fetch the server's hints", async () => {
        saveSession({ hints: 2 });
        const { result } = renderHook(() => useGameController(), { wrapper });

        await act(async () => {});

        expect(mockGetHintState).not.toHaveBeenCalled();
        expect(lockedIds(result.current.gameState.pieces)).toEqual(solvedPieces.slice(0, 2).map(p => p.id));
    });

    it("restored board, hint fetch fails: keeps the board as it is", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, userPieces: 1, serverHints: new Error("Failed to load hint state") });

        const placedIds = result.current.gameState.pieces.filter(p => p.position).map(p => p.id);
        expect(placedIds).toEqual(solvedPieces.slice(0, 2).map(p => p.id));
        expect(result.current.hintMessage).toBeNull();
        expect(logToServer).toHaveBeenCalledWith("error", expect.any(String), expect.any(Error));
    });

    it("restored board, date changed during the hint fetch: drops the fetched hints", async () => {
        let resolveLoad: (pieces: Piece[]) => void = () => {};
        const serverHints = new Promise<Piece[]>(resolve => {
            resolveLoad = resolve;
        });
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 1, serverHints });

        await act(async () => {
            result.current.handleDateChange({ mode: "normal", month: 0, day: 2 });
            await Promise.resolve();
        });
        await act(async () => {
            resolveLoad(solvedPieces.slice(0, 3));
            await serverHints;
        });

        expect(result.current.gameState.currentDate).toEqual({ mode: "normal", month: 0, day: 2 });
        expect(lockedIds(result.current.gameState.pieces)).toEqual([]);
    });

    it("restored board with hints the server does not have: clears them on load", async () => {
        const { result } = await renderSignedIn({ tokenBalance: 0, hints: 2, serverHints: [] });

        expect(lockedIds(result.current.gameState.pieces)).toEqual([]);
        expect(result.current.hintAvailability).toBe("free");
    });

    it("STALE_HINT_NUMBER with no hints on the server: clears the stale hint pieces", async () => {
        // e.g. the server data was restored from a backup taken before these hints
        mockGetHint.mockRejectedValue(new HintRequestError("Your hints are out of date.", "STALE_HINT_NUMBER", 2));
        mockGetHintState.mockResolvedValue([]);
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(lockedIds(result.current.gameState.pieces)).toEqual([]);
        expect(result.current.hintAvailability).toBe("free");
    });

    it("STALE_HINT_NUMBER: keeps the board's hints when the reload fails", async () => {
        mockGetHint.mockRejectedValue(new HintRequestError("Your hints are out of date.", "STALE_HINT_NUMBER", 2));
        mockGetHintState.mockRejectedValue(new Error("Failed to load hint state: Too Many Requests"));
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(lockedIds(result.current.gameState.pieces)).toEqual([solvedPieces[0].id]);
    });

    it("STALE_HINT_NUMBER: drops the reloaded hints when the user switched dates meanwhile", async () => {
        mockGetHint.mockRejectedValue(new HintRequestError("Your hints are out of date.", "STALE_HINT_NUMBER", 2));
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, settings: { skipTokenConfirm: true } });

        let resolveStale: (pieces: Piece[]) => void = () => {};
        mockGetHintState.mockImplementationOnce(() => new Promise<Piece[]>(resolve => {
            resolveStale = resolve;
        }));

        let pending: Promise<void> = Promise.resolve();
        await act(async () => {
            pending = result.current.handleHint();
            await Promise.resolve();
        });
        await act(async () => {
            result.current.handleDateChange({ mode: "normal", month: 0, day: 2 });
            await Promise.resolve();
        });
        await act(async () => {
            resolveStale([solvedPieces[0], solvedPieces[1], solvedPieces[2]]);
            await pending;
        });

        expect(result.current.gameState.currentDate).toEqual({ mode: "normal", month: 0, day: 2 });
        expect(lockedIds(result.current.gameState.pieces)).toEqual([]);
    });

    it("STALE_HINT_NUMBER: reloads the hints from the server without an error", async () => {
        mockGetHint.mockRejectedValue(new HintRequestError("Your hints are out of date.", "STALE_HINT_NUMBER", 2));
        mockGetHintState.mockResolvedValue([solvedPieces[0], solvedPieces[1], solvedPieces[2]]);
        const { result } = await renderSignedIn({ tokenBalance: 2, hints: 1, settings: { skipTokenConfirm: true } });

        await act(async () => {
            await result.current.handleHint();
        });

        expect(lockedIds(result.current.gameState.pieces)).toHaveLength(3);
        expect(result.current.hintMessage).toBeNull();
        expect(setTokenBalance).toHaveBeenCalledWith(2);
    });
});

describe("useGameController post-solve timing", () => {
    const user = { id: "u1", isAdmin: false };

    const renderSolvable = (completedDates: { month: number; day: number }[]) => {
        const pieces = solvedPieces.map(p => (p.id === lastPiece.id ? { ...p, position: null } : p));
        localStorage.setItem(SESSION_KEY, JSON.stringify({ date: { month: 0, day: 1 }, pieces, isSolved: false }));
        const signedInWrapper = ({ children }: { children: ReactNode }) =>
            withModeProvider({ user, completedDates, children });
        return renderHook(() => useGameController(), { wrapper: signedInWrapper });
    };

    beforeEach(() => {
        jest.useFakeTimers({ now: new Date(2024, 0, 1, 12) });
        localStorage.clear();
        (getHintState as jest.Mock).mockReset().mockResolvedValue([]);
        (recordStart as jest.Mock).mockResolvedValue("saved");
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("waits for the token to land before opening stats on a first solve", async () => {
        (recordCompletion as jest.Mock).mockResolvedValue({ outcome: "saved", tokenGranted: true });
        const { result } = renderSolvable([]);

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        await act(async () => {
            await Promise.resolve();
        });
        act(() => {
            jest.advanceTimersByTime(1500);
        });

        expect(result.current.pendingTokenFlights).toBe(1);
        expect(result.current.modals.stats.isOpen).toBe(false);

        act(() => result.current.landTokenFlight());
        act(() => {
            jest.advanceTimersByTime(250);
        });

        expect(result.current.pendingTokenFlights).toBe(0);
        expect(result.current.modals.stats.isOpen).toBe(true);
    });

    it("adds the earned token at the grant, and shows it once the flight lands", async () => {
        // Counting at the grant keeps the balance right if the layout remounts mid-flight
        // (a rotation) or a server balance arrives during the flight
        (recordCompletion as jest.Mock).mockResolvedValue({ outcome: "saved", tokenGranted: true });
        const adjustTokenBalance = jest.fn();
        const pieces = solvedPieces.map(p => (p.id === lastPiece.id ? { ...p, position: null } : p));
        localStorage.setItem(SESSION_KEY, JSON.stringify({ date: { month: 0, day: 1 }, pieces, isSolved: false }));
        const wrapper3 = ({ children }: { children: ReactNode }) =>
            withModeProvider({ user, completedDates: [], tokenBalance: 3, adjustTokenBalance, children });
        const { result } = renderHook(() => useGameController(), { wrapper: wrapper3 });

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        await act(async () => {
            await Promise.resolve();
        });

        expect(adjustTokenBalance).toHaveBeenCalledWith(1);
        expect(result.current.pendingTokenFlights).toBe(1);
        // The mock context stays at 3; the shown balance holds back the token in flight
        expect(result.current.tokenBalance).toBe(2);

        act(() => result.current.landTokenFlight());

        expect(adjustTokenBalance).toHaveBeenCalledTimes(1);
        expect(result.current.tokenBalance).toBe(3);
    });

    it("opens stats at 3000 ms, after the finale, when the date was already solved", async () => {
        (recordCompletion as jest.Mock).mockResolvedValue({ outcome: "saved", tokenGranted: false });
        const { result } = renderSolvable([{ month: 0, day: 1 }]);
        await act(async () => {}); // let the load-time hint fetch settle

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        act(() => {
            jest.advanceTimersByTime(3000);
        });

        expect(result.current.modals.stats.isOpen).toBe(true);
    });

    it("falls back to opening stats when an expected token never arrives", async () => {
        (recordCompletion as jest.Mock).mockResolvedValue({ outcome: "saved", tokenGranted: false });
        const { result } = renderSolvable([]);

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        await act(async () => {
            await Promise.resolve();
        });
        act(() => {
            jest.advanceTimersByTime(3000);
        });

        expect(result.current.modals.stats.isOpen).toBe(true);
    });

    it("opens no stats before the server has answered the save", async () => {
        let answer: (value: unknown) => void = () => {};
        (recordCompletion as jest.Mock).mockReturnValue(new Promise((resolve) => {
            answer = resolve;
        }));
        const { result } = renderSolvable([]);

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        act(() => {
            jest.advanceTimersByTime(5000);
        });
        expect(result.current.modals.stats.isOpen).toBe(false);

        await act(async () => {
            answer({ outcome: "saved", tokenGranted: false });
        });
        act(() => {
            jest.advanceTimersByTime(0);
        });
        expect(result.current.modals.stats.isOpen).toBe(true);
    });

    it("opens no stats when the solve cannot be saved", async () => {
        (recordCompletion as jest.Mock).mockResolvedValue({ outcome: "failed", tokenGranted: false });
        const { result } = renderSolvable([]);

        act(() => result.current.handlePieceDrop(lastPiece.position!, { pieceId: lastPiece.id }));
        await act(async () => {
            await Promise.resolve();
        });
        act(() => {
            jest.advanceTimersByTime(5000);
        });

        expect(result.current.modals.stats.isOpen).toBe(false);
    });
});

describe("useGameController modes", () => {
    beforeEach(() => {
        // Mon, Dec 21 2026
        jest.useFakeTimers({ now: new Date(2026, 11, 21, 12) });
        localStorage.clear();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    const renderIn = (props: Omit<React.ComponentProps<typeof ModeProvider>, "children">) => renderHook(() => ({ game: useGameController(), mode: useMode() }), {
        wrapper: ({ children }: { children: ReactNode }) => React.createElement(ModeProvider, { ...props, children: React.createElement(MockUserProvider, { children }) })
    });

    it("opens today's puzzle of the mode", () => {
        const { result } = renderIn({ initialMode: "hard" });

        expect(result.current.game.gameState.currentDate).toEqual({ mode: "hard", month: 11, day: 21, weekday: 1 });
        expect(result.current.game.gameState.pieces).toHaveLength(10);
    });

    it("opens the puzzle that a mode switch carries", () => {
        const { result } = renderIn({ initialMode: "hard", initialStartPuzzle: { mode: "hard", month: 11, day: 5, weekday: 6 } });

        expect(result.current.game.gameState.currentDate).toEqual({ mode: "hard", month: 11, day: 5, weekday: 6 });
    });

    it("restores the saved hard board when it is for the puzzle that opens", () => {
        const puzzle = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;
        const pieces = findFirstSolution(HARD_MODE, puzzle)!.map((piece, index) => (index === 0 ? piece : { ...piece, position: null }));
        localStorage.setItem("calendar-puzzle-session-hard", JSON.stringify({ date: puzzle, pieces, isSolved: false }));

        const restored = renderIn({ initialMode: "hard", initialStartPuzzle: puzzle });
        expect(restored.result.current.game.gameState.pieces.filter(piece => piece.position)).toHaveLength(1);

        // Another puzzle than the saved one starts a fresh board
        const other = renderIn({ initialMode: "hard" });
        expect(other.result.current.game.gameState.pieces.filter(piece => piece.position)).toHaveLength(0);
    });

    it("offers today's hard puzzle from the normal mode, until it is solved", () => {
        const today = { mode: "hard", month: 11, day: 21, weekday: 1 } as const;
        expect(renderIn({ initialMode: "normal" }).result.current.game.offeredPuzzle).toEqual(today);

        const solved = renderHook(() => useGameController(), {
            wrapper: ({ children }: { children: ReactNode }) => React.createElement(ModeProvider, {
                initialMode: "normal",
                children: React.createElement(MockUserProvider, { hardCompleted: [today], children })
            })
        });
        expect(solved.result.current.offeredPuzzle).toBeNull();
    });

    it("counts the solves of every mode, like the token balance", () => {
        const { result } = renderHook(() => useGameController(), {
            wrapper: ({ children }: { children: ReactNode }) => withModeProvider({
                children,
                completedDates: [{ month: 0, day: 2 }],
                easyCompleted: [{ day: 5 }, { day: 6 }],
                hardCompleted: [{ month: 0, day: 2, weekday: 2 }]
            })
        });

        expect(result.current.solvedCount).toBe(4);
    });

    it("offers nothing from the hard mode", () => {
        const { result } = renderIn({ initialMode: "hard" });

        expect(result.current.game.offeredPuzzle).toBeNull();
    });

    it("switches to the offered puzzle", () => {
        const { result } = renderIn({ initialMode: "normal" });

        act(() => result.current.game.handlePlayOtherMode(result.current.game.offeredPuzzle!));

        expect(result.current.mode.mode).toBe("hard");
        expect(result.current.mode.startPuzzle).toEqual({ mode: "hard", month: 11, day: 21, weekday: 1 });
    });

    it("changes the hard puzzle by date and weekday", () => {
        const { result } = renderIn({ initialMode: "hard" });

        act(() => result.current.game.handleDateChange({ mode: "hard", month: 0, day: 1, weekday: 3 }));

        expect(result.current.game.gameState.currentDate).toEqual({ mode: "hard", month: 0, day: 1, weekday: 3 });
    });
});
