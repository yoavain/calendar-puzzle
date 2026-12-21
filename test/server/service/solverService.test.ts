import type { FastifyBaseLogger } from "fastify";
import { getSolution } from "../../../src/server/db/stores/normalStore";
import { getHintPieces } from "../../../src/server/service/solverService";
import { hashString } from "../../../src/server/utils/dateUtils";
import { makeEightPieces } from "../rest/helpers/fixtures";
import type { Puzzle } from "../../../src/common/puzzle";
import type { Piece } from "../../../src/common/types";
import { getSolution as hardGetSolution } from "../../../src/server/db/stores/hardStore";

jest.mock("../../../src/server/db/stores/normalStore", () => ({
    getSolution: jest.fn(),
    saveSolution: jest.fn()
}));

// The store index also loads the hard store, which opens the connection pool
jest.mock("../../../src/server/db/connection", () => ({ db: {}, pool: {} }));

jest.mock("../../../src/server/db/stores/hardStore", () => ({
    getSolution: jest.fn(),
    saveSolution: jest.fn()
}));

jest.mock("../../../src/server/config", () => ({
    config: { paths: { root: "." } }
}));

const log = { info: jest.fn(), error: jest.fn() } as unknown as FastifyBaseLogger;
const mockGetSolution = getSolution as jest.Mock;
const JAN_1: Puzzle = { mode: "normal", month: 0, day: 1 };
const APR_15: Puzzle = { mode: "normal", month: 3, day: 15 };

describe("getHintPieces", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetSolution.mockResolvedValue(makeEightPieces());
    });

    it("keeps hint #1 on today's formula", async () => {
        const pieces = makeEightPieces();
        const [first] = await getHintPieces(JAN_1, 1, log);
        expect(first).toEqual(pieces[hashString("01-01") % 8 % pieces.length]);
    });

    it("steps through the solution from the hashed start index", async () => {
        const pieces = makeEightPieces();
        const start = hashString("01-01") % 8;
        const hints = await getHintPieces(JAN_1, 7, log);
        expect(hints).toEqual(Array.from({ length: 7 }, (_, k) => pieces[(start + k) % 8]));
        expect(new Set(hints.map(h => h.id)).size).toBe(7);
    });

    it("returns the same sequence on every call (every player gets the same hints)", async () => {
        expect(await getHintPieces(APR_15, 4, log)).toEqual(await getHintPieces(APR_15, 4, log));
    });

    it("returns [] for count 0 without solving", async () => {
        expect(await getHintPieces(JAN_1, 0, log)).toEqual([]);
        expect(mockGetSolution).not.toHaveBeenCalled();
    });
});

describe("getHintPieces (hard mode)", () => {
    const SAT_DEC_5: Puzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };
    const tenPieces = Array.from({ length: 10 }, (_, i) => ({
        id: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12][i] as Piece["id"],
        position: { x: i % 7, y: Math.floor(i / 7) },
        isFlippedH: false,
        isFlippedV: false,
        rotation: 0 as const
    }));

    beforeEach(() => {
        jest.clearAllMocks();
        (hardGetSolution as jest.Mock).mockResolvedValue(tenPieces);
    });

    it("reads the hard cache, and not the normal one", async () => {
        await getHintPieces(SAT_DEC_5, 1, log);
        expect(hardGetSolution).toHaveBeenCalledWith(SAT_DEC_5, log);
        expect(mockGetSolution).not.toHaveBeenCalled();
    });

    it("starts at the hashed index of the key, over all 10 pieces", async () => {
        // The key is MM-DD-W. A change of the key or of the modulus moves every hint of every player.
        const start = hashString("12-05-6") % 10;
        const hints = await getHintPieces(SAT_DEC_5, 9, log);
        expect(hints).toEqual(Array.from({ length: 9 }, (_, k) => tenPieces[(start + k) % 10]));
        expect(new Set(hints.map(h => h.id)).size).toBe(9);
    });
});
