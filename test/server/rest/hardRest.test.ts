import type { FastifyInstance } from "fastify";
import { buildTestServer } from "./helpers/buildTestServer";
import { mockUser } from "./helpers/fixtures";
import { registerHintRoutes } from "../../../src/server/rest/hintRest";
import { registerStatsRoutes } from "../../../src/server/rest/statsRest";
import * as hardStore from "../../../src/server/db/stores/hardStore";
import * as normalStore from "../../../src/server/db/stores/normalStore";
import { getHintPieces } from "../../../src/server/service/solverService";
import { submitInvalidSolutionReport } from "../../../src/server/service/issueSubmitter";
import { HARD_MODE } from "../../../src/common/modes/hard";
import type { HardPuzzle } from "../../../src/common/puzzle";
import { findFirstSolution } from "../../../src/common/solver/firstSolution";

jest.mock("../../../src/server/db/connection", () => ({ db: {} }));
jest.mock("../../../src/server/db/stores/normalStore", () => ({
    spendHint: jest.fn(), getHintsUsed: jest.fn(), recordStart: jest.fn(), recordCompletion: jest.fn()
}));
jest.mock("../../../src/server/db/stores/hardStore", () => ({
    spendHint: jest.fn(), getHintsUsed: jest.fn(), recordStart: jest.fn(), recordCompletion: jest.fn()
}));
jest.mock("../../../src/server/service/solverService", () => ({ getHintPieces: jest.fn() }));
jest.mock("../../../src/server/service/issueSubmitter", () => ({ submitInvalidSolutionReport: jest.fn() }));

const mockRecordCompletion = hardStore.recordCompletion as jest.Mock;
const mockRecordStart = hardStore.recordStart as jest.Mock;
const mockSpendHint = hardStore.spendHint as jest.Mock;
const mockGetHintsUsed = hardStore.getHintsUsed as jest.Mock;
const mockGetHintPieces = getHintPieces as jest.Mock;
const mockReport = submitInvalidSolutionReport as jest.Mock;

const SAT_DEC_5: HardPuzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };
const solution = findFirstSolution(HARD_MODE, SAT_DEC_5)!;
const body = { month: 11, day: 5, weekday: 6, solvedOn: "2026-12-05", pieces: solution };

const post = (server: FastifyInstance, url: string, payload: object) =>
    server.inject({ method: "POST", url, headers: { "content-type": "application/json" }, payload });
const complete = (server: FastifyInstance, payload: object) => post(server, "/api/hard/stats/complete", payload);

describe("hard mode routes", () => {
    let guest: FastifyInstance;
    let server: FastifyInstance;

    beforeAll(async () => {
        const register = (app: FastifyInstance) => {
            registerStatsRoutes(app);
            registerHintRoutes(app);
        };
        guest = await buildTestServer(register);
        server = await buildTestServer(register, mockUser);
    });

    afterAll(async () => {
        await guest.close();
        await server.close();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockRecordCompletion.mockResolvedValue({ tokenGranted: true, streakDayAdded: true });
        mockSpendHint.mockResolvedValue({ ok: true, hintsUsed: 1, tokenBalance: 3 });
        mockGetHintsUsed.mockResolvedValue(0);
        mockGetHintPieces.mockResolvedValue([]);
        mockReport.mockResolvedValue(undefined);
    });

    describe("POST /api/hard/stats/complete", () => {
        it("returns 401 for a guest", async () => {
            expect((await complete(guest, body)).statusCode).toBe(401);
        });

        it("records a solve and reports the token and the streak day", async () => {
            const res = await complete(server, body);

            expect(res.statusCode).toBe(200);
            expect(res.json()).toEqual({ success: true, tokenGranted: true, streakDayAdded: true });
            expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, "2026-12-05");
            expect(normalStore.recordCompletion).not.toHaveBeenCalled();
        });

        it("reports a replay: a streak day and no token", async () => {
            mockRecordCompletion.mockResolvedValue({ tokenGranted: false, streakDayAdded: true });

            const res = await complete(server, body);

            expect(res.json()).toEqual({ success: true, tokenGranted: false, streakDayAdded: true });
        });

        it("passes a late solve from another day to the store, which decides about the streak", async () => {
            await complete(server, { ...body, solvedOn: "2026-12-12" });
            expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, "2026-12-12");
        });

        it.each(["2026-02-31", "2026-12-5", "20261205", "not a date"])("saves the solve but gives no streak day for the solve date %p", async (solvedOn) => {
            const res = await complete(server, { ...body, solvedOn });

            expect(res.statusCode).toBe(200);
            expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, undefined);
        });

        it("saves the solve but gives no streak day for a date that no device can have yet", async () => {
            const res = await complete(server, { ...body, solvedOn: "2999-01-01" });

            expect(res.statusCode).toBe(200);
            expect(res.json()).toMatchObject({ success: true, tokenGranted: true });
            expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, undefined);
        });

        it("saves the solve when the request has no solve date", async () => {
            const { solvedOn: _omitted, ...withoutDate } = body;

            const res = await complete(server, withoutDate);

            expect(res.statusCode).toBe(200);
            expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, undefined);
        });

        it("accepts the date of a device that is one day ahead of the server", async () => {
            const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
            expect((await complete(server, { ...body, solvedOn: tomorrow })).statusCode).toBe(200);
            expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, tomorrow);
        });

        it.each([
            ["a missing weekday", { weekday: undefined }],
            ["a weekday of 7", { weekday: 7 }],
            ["9 pieces", { pieces: solution.slice(1) }],
            ["a piece of the normal board", { pieces: [{ ...solution[0], id: 1 }, ...solution.slice(1)] }]
        ])("returns 400 for %s", async (_name, change) => {
            const res = await complete(server, { ...body, ...change });
            expect(res.statusCode).toBe(400);
            expect(mockRecordCompletion).not.toHaveBeenCalled();
        });

        it("returns 400 and files a report when the pieces solve another weekday", async () => {
            const res = await complete(server, { ...body, weekday: 5 });

            expect(res.statusCode).toBe(400);
            expect(res.json()).toEqual({ error: "Invalid solution" });
            expect(mockRecordCompletion).not.toHaveBeenCalled();
            expect(mockReport).toHaveBeenCalledWith(expect.any(Array), { mode: "hard", month: 11, day: 5, weekday: 5 }, SAT_DEC_5);
        });
    });

    describe("POST /api/hard/stats/start", () => {
        it("records the start of a puzzle", async () => {
            const res = await post(server, "/api/hard/stats/start", { month: 11, day: 5, weekday: 6 });

            expect(res.statusCode).toBe(200);
            expect(mockRecordStart).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5);
        });

        it("returns 400 for a day that the month does not have", async () => {
            const res = await post(server, "/api/hard/stats/start", { month: 1, day: 30, weekday: 6 });
            expect(res.statusCode).toBe(400);
            expect(mockRecordStart).not.toHaveBeenCalled();
        });

        it("accepts February 29", async () => {
            expect((await post(server, "/api/hard/stats/start", { month: 1, day: 29, weekday: 2 })).statusCode).toBe(200);
        });
    });

    describe("PUT /api/hard/hint", () => {
        const put = (payload: object) => server.inject({ method: "PUT", url: "/api/hard/hint", headers: { "content-type": "application/json" }, payload });

        it("allows hint number 9 and returns the hints of the puzzle", async () => {
            mockSpendHint.mockResolvedValue({ ok: true, hintsUsed: 9, tokenBalance: 0 });

            const res = await put({ month: 11, day: 5, weekday: 6, hintNumber: 9 });

            expect(res.statusCode).toBe(200);
            expect(mockSpendHint).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5, 9);
            expect(mockGetHintPieces).toHaveBeenCalledWith(SAT_DEC_5, 9, expect.anything());
        });

        it("returns 400 for hint number 10", async () => {
            expect((await put({ month: 11, day: 5, weekday: 6, hintNumber: 10 })).statusCode).toBe(400);
            expect(mockSpendHint).not.toHaveBeenCalled();
        });

        it("returns 400 without a weekday", async () => {
            expect((await put({ month: 11, day: 5, hintNumber: 1 })).statusCode).toBe(400);
        });

        it("returns 409 with the balance when the store refuses", async () => {
            mockSpendHint.mockResolvedValue({ ok: false, code: "NO_TOKENS", tokenBalance: 0 });

            const res = await put({ month: 11, day: 5, weekday: 6, hintNumber: 2 });

            expect(res.statusCode).toBe(409);
            expect(res.json()).toMatchObject({ code: "NO_TOKENS", tokenBalance: 0 });
        });

        it("keeps the maximum of 7 hints on the normal path", async () => {
            const res = await server.inject({ method: "PUT", url: "/api/hint", headers: { "content-type": "application/json" }, payload: { month: 0, day: 1, hintNumber: 8 } });
            expect(res.statusCode).toBe(400);
        });
    });

    describe("GET /api/hard/hint/:puzzle/state", () => {
        it("returns the hints that the user has used", async () => {
            mockGetHintsUsed.mockResolvedValue(2);

            const res = await server.inject({ method: "GET", url: "/api/hard/hint/12-05-6/state" });

            expect(res.statusCode).toBe(200);
            expect(mockGetHintsUsed).toHaveBeenCalledWith(mockUser.id, SAT_DEC_5);
            expect(mockGetHintPieces).toHaveBeenCalledWith(SAT_DEC_5, 2, expect.anything());
        });

        it.each(["12-05", "12-05-7", "13-05-1", "02-30-1"])("returns 400 for the puzzle %p", async (key) => {
            const res = await server.inject({ method: "GET", url: `/api/hard/hint/${key}/state` });
            expect(res.statusCode).toBe(400);
        });
    });
});
