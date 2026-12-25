import type { FastifyInstance } from "fastify";
import { buildTestServer } from "./helpers/buildTestServer";
import { mockUser } from "./helpers/fixtures";
import { registerHintRoutes } from "../../../src/server/rest/hintRest";
import { registerStatsRoutes } from "../../../src/server/rest/statsRest";
import * as easyStore from "../../../src/server/db/stores/easyStore";
import { getHintPieces } from "../../../src/server/service/solverService";
import { submitInvalidSolutionReport } from "../../../src/server/service/issueSubmitter";
import { EASY_MODE } from "../../../src/common/modes/easy";
import type { EasyPuzzle } from "../../../src/common/puzzle";
import { findFirstSolution } from "../../../src/common/solver/firstSolution";

jest.mock("../../../src/server/db/connection", () => ({ db: {} }));
jest.mock("../../../src/server/db/stores/easyStore", () => ({
    spendHint: jest.fn(), getHintsUsed: jest.fn(), recordStart: jest.fn(), recordCompletion: jest.fn()
}));
jest.mock("../../../src/server/service/solverService", () => ({ getHintPieces: jest.fn() }));
jest.mock("../../../src/server/service/issueSubmitter", () => ({ submitInvalidSolutionReport: jest.fn() }));

const mockRecordCompletion = easyStore.recordCompletion as jest.Mock;
const mockRecordStart = easyStore.recordStart as jest.Mock;
const mockSpendHint = easyStore.spendHint as jest.Mock;
const mockGetHintsUsed = easyStore.getHintsUsed as jest.Mock;
const mockGetHintPieces = getHintPieces as jest.Mock;
const mockReport = submitInvalidSolutionReport as jest.Mock;

const DAY_31: EasyPuzzle = { mode: "easy", day: 31 };
const pieces = findFirstSolution(EASY_MODE, DAY_31)!;

describe("easy mode routes", () => {
    let guest: FastifyInstance;
    let server: FastifyInstance;
    const send = (method: "POST" | "PUT", url: string, payload: object, app = server) =>
        app.inject({ method, url, headers: { "content-type": "application/json" }, payload });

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
        mockRecordCompletion.mockResolvedValue({ tokenGranted: true });
        mockSpendHint.mockResolvedValue({ ok: true, hintsUsed: 5, tokenBalance: 3 });
        mockGetHintsUsed.mockResolvedValue(2);
        mockGetHintPieces.mockResolvedValue([]);
        mockReport.mockResolvedValue(undefined);
    });

    it("records a solve and reports the token", async () => {
        const res = await send("POST", "/api/easy/stats/complete", { day: 31, pieces });

        expect(res.statusCode).toBe(200);
        expect(res.json()).toEqual({ success: true, tokenGranted: true });
        expect(mockRecordCompletion).toHaveBeenCalledWith(mockUser.id, DAY_31);
    });

    it("refuses a guest", async () => {
        expect((await send("POST", "/api/easy/stats/complete", { day: 31, pieces }, guest)).statusCode).toBe(401);
    });

    it("refuses and reports the solution of another day", async () => {
        const res = await send("POST", "/api/easy/stats/complete", { day: 30, pieces });

        expect(res.statusCode).toBe(400);
        expect(mockRecordCompletion).not.toHaveBeenCalled();
        expect(mockReport).toHaveBeenCalledWith(expect.any(Array), { mode: "easy", day: 30 }, DAY_31);
    });

    it("records a start of a day from 1 to 31 only", async () => {
        expect((await send("POST", "/api/easy/stats/start", { day: 31 })).statusCode).toBe(200);
        expect(mockRecordStart).toHaveBeenCalledWith(mockUser.id, DAY_31);
        expect((await send("POST", "/api/easy/stats/start", { day: 32 })).statusCode).toBe(400);
        expect((await send("POST", "/api/easy/stats/start", { month: 1 })).statusCode).toBe(400);
    });

    it("allows hint 5 and refuses hint 6", async () => {
        expect((await send("PUT", "/api/easy/hint", { day: 31, hintNumber: 5 })).statusCode).toBe(200);
        expect(mockGetHintPieces).toHaveBeenCalledWith(DAY_31, 5, expect.anything());
        expect((await send("PUT", "/api/easy/hint", { day: 31, hintNumber: 6 })).statusCode).toBe(400);
    });

    it("reads the hint state of a day", async () => {
        expect((await server.inject({ method: "GET", url: "/api/easy/hint/31/state" })).statusCode).toBe(200);
        expect(mockGetHintsUsed).toHaveBeenCalledWith(mockUser.id, DAY_31);
        expect((await server.inject({ method: "GET", url: "/api/easy/hint/12-31/state" })).statusCode).toBe(400);
    });
});
