import type { SessionData } from "../../src/client/hooks/useGameSession";
import { clearSession, loadSession, saveSession } from "../../src/client/hooks/useGameSession";
import type { Piece } from "../../src/common/types";
import type { PieceId } from "../../src/common/pieceData";

describe("useGameSession", () => {
    const STORAGE_KEY = "calendar-puzzle-session";

    const mockStorage: Record<string, string> = {};
    const localStorageMock = {
        getItem: jest.fn((key: string) => mockStorage[key] ?? null),
        setItem: jest.fn((key: string, value: string) => {
            mockStorage[key] = value; 
        }),
        removeItem: jest.fn((key: string) => {
            delete mockStorage[key]; 
        })
    };

    beforeAll(() => {
        Object.defineProperty(globalThis, "localStorage", {
            value: localStorageMock,
            writable: true
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        for (const key of Object.keys(mockStorage)) {
            delete mockStorage[key];
        }
    });

    const makePiece = (id: PieceId): Piece => ({
        id,
        position: null,
        rotation: 0,
        isFlippedH: false,
        isFlippedV: false,
        isLocked: false
    });

    const makeSession = (): SessionData => ({
        date: { mode: "normal", month: 0, day: 1 },
        pieces: [makePiece(1), makePiece(2)],
        isSolved: false
    });

    describe("saveSession", () => {
        it("should serialize and store session data", () => {
            const data = makeSession();
            saveSession(data);
            expect(localStorageMock.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(data));
        });

        it("should not throw when localStorage throws", () => {
            localStorageMock.setItem.mockImplementationOnce(() => {
                throw new Error("quota exceeded"); 
            });
            expect(() => saveSession(makeSession())).not.toThrow();
        });
    });

    describe("loadSession", () => {
        it("should return null when no session exists", () => {
            expect(loadSession("normal")).toBeNull();
        });

        it("should return parsed session data", () => {
            const data = makeSession();
            mockStorage[STORAGE_KEY] = JSON.stringify(data);
            const result = loadSession("normal");
            expect(result).toEqual(data);
        });

        it("should return null on corrupted JSON", () => {
            mockStorage[STORAGE_KEY] = "not-valid-json{{{";
            expect(loadSession("normal")).toBeNull();
        });

        it("should return null when getItem throws", () => {
            localStorageMock.getItem.mockImplementationOnce(() => {
                throw new Error("access denied"); 
            });
            expect(loadSession("normal")).toBeNull();
        });
    });

    describe("the hard mode", () => {
        const HARD_KEY = "calendar-puzzle-session-hard";
        const hardSession = (): SessionData => ({ ...makeSession(), date: { mode: "hard", month: 11, day: 5, weekday: 6 } });

        it("keeps the hard board under its own key, and leaves the normal board alone", () => {
            saveSession(hardSession());
            saveSession(makeSession());

            expect(mockStorage[HARD_KEY]).toBe(JSON.stringify(hardSession()));
            expect(loadSession("hard")).toEqual(hardSession());
            expect(loadSession("normal")).toEqual(makeSession());
        });

        it("clears one mode only", () => {
            saveSession(hardSession());
            saveSession(makeSession());

            clearSession("hard");

            expect(loadSession("hard")).toBeNull();
            expect(loadSession("normal")).not.toBeNull();
        });

        it("reads a normal board that was stored before the modes, which has no mode field", () => {
            mockStorage[STORAGE_KEY] = JSON.stringify({ date: { month: 0, day: 1 }, pieces: [makePiece(1)], isSolved: true });

            expect(loadSession("normal")).toEqual({ date: { mode: "normal", month: 0, day: 1 }, pieces: [makePiece(1)], isSolved: true });
        });

        it("ignores a hard board without a weekday, and a board without pieces", () => {
            mockStorage[HARD_KEY] = JSON.stringify({ date: { month: 11, day: 5 }, pieces: [], isSolved: false });
            mockStorage[STORAGE_KEY] = JSON.stringify({ date: { month: 0, day: 1 }, isSolved: false });

            expect(loadSession("hard")).toBeNull();
            expect(loadSession("normal")).toBeNull();
        });
    });

    describe("clearSession", () => {
        it("should remove the storage key", () => {
            mockStorage[STORAGE_KEY] = "something";
            clearSession("normal");
            expect(localStorageMock.removeItem).toHaveBeenCalledWith(STORAGE_KEY);
        });

        it("should not throw when localStorage throws", () => {
            localStorageMock.removeItem.mockImplementationOnce(() => {
                throw new Error("access denied"); 
            });
            expect(() => clearSession("normal")).not.toThrow();
        });
    });
});
