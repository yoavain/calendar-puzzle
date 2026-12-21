import type { FastifyInstance } from "fastify";
import { buildTestServer } from "./helpers/buildTestServer";
import { mockUser } from "./helpers/fixtures";
import { registerAdminRoutes } from "../../../src/server/rest/adminRest";
import { db } from "../../../src/server/db/connection";
import * as hardStore from "../../../src/server/db/stores/hardStore";
import * as normalStore from "../../../src/server/db/stores/normalStore";
import { solvePuzzle } from "../../../src/server/service/solverService";

jest.mock("../../../src/server/db/connection", () => ({ db: { select: jest.fn() } }));
jest.mock("../../../src/server/db/stores/normalStore", () => ({ getHallOfFameCounts: jest.fn() }));
jest.mock("../../../src/server/db/stores/hardStore", () => ({ getHallOfFameCounts: jest.fn() }));
jest.mock("../../../src/server/service/solverService", () => ({ solvePuzzle: jest.fn() }));
jest.mock("../../../src/server/config", () => ({ config: { hallOfFame: { pepper: "test-pepper" } } }));

const mockSelect = db.select as jest.Mock;
const mockSolve = solvePuzzle as jest.Mock;
const mockNormalCounts = normalStore.getHallOfFameCounts as jest.Mock;
const mockHardCounts = hardStore.getHallOfFameCounts as jest.Mock;

/** The lookup of the user row in requireAdmin */
const setAdmin = (isAdmin: boolean) => mockSelect.mockReturnValue({
    from: () => ({ where: () => Promise.resolve([{ isAdmin }]) })
});

describe("adminRest", () => {
    let server: FastifyInstance;

    beforeAll(async () => {
        server = await buildTestServer(registerAdminRoutes, mockUser);
    });

    afterAll(async () => {
        await server.close();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        setAdmin(true);
        mockSolve.mockResolvedValue([]);
        mockNormalCounts.mockResolvedValue([{ userId: mockUser.id, daysPlayed: 3, daysSolved: 2, daysPlayedWithHint: 1, daysSolvedWithHint: 1 }]);
        mockHardCounts.mockResolvedValue([{ userId: mockUser.id, daysPlayed: 9, daysSolved: 7, daysPlayedWithHint: 0, daysSolvedWithHint: 0 }]);
    });

    describe("admin solution", () => {
        it("solves a normal date", async () => {
            const res = await server.inject({ method: "GET", url: "/api/admin/solution/01-15" });

            expect(res.statusCode).toBe(200);
            expect(mockSolve).toHaveBeenCalledWith({ mode: "normal", month: 0, day: 15 }, expect.anything());
        });

        it("solves a hard puzzle by its date and weekday", async () => {
            const res = await server.inject({ method: "GET", url: "/api/hard/admin/solution/12-05-6" });

            expect(res.statusCode).toBe(200);
            expect(mockSolve).toHaveBeenCalledWith({ mode: "hard", month: 11, day: 5, weekday: 6 }, expect.anything());
        });

        it.each(["/api/hard/admin/solution/12-05", "/api/hard/admin/solution/12-05-7", "/api/admin/solution/12-05-6"])("returns 400 for %s", async (url) => {
            const res = await server.inject({ method: "GET", url });
            expect(res.statusCode).toBe(400);
            expect(mockSolve).not.toHaveBeenCalled();
        });

        it("returns 400 for a day that the month does not have", async () => {
            expect((await server.inject({ method: "GET", url: "/api/hard/admin/solution/02-30-1" })).statusCode).toBe(400);
        });

        it("returns 403 for a user who is not an admin, in both modes", async () => {
            setAdmin(false);

            expect((await server.inject({ method: "GET", url: "/api/admin/solution/01-15" })).statusCode).toBe(403);
            expect((await server.inject({ method: "GET", url: "/api/hard/admin/solution/12-05-6" })).statusCode).toBe(403);
            expect(mockSolve).not.toHaveBeenCalled();
        });
    });

    describe("hall of fame", () => {
        it("counts the normal tables on the normal path and the hard tables on the hard path", async () => {
            const normal = await server.inject({ method: "GET", url: "/api/hall-of-fame" });
            const hard = await server.inject({ method: "GET", url: "/api/hard/hall-of-fame" });

            expect(normal.json().users[0]).toMatchObject({ isCurrentUser: true, daysPlayed: 3, daysSolved: 2 });
            expect(hard.json().users[0]).toMatchObject({ isCurrentUser: true, daysPlayed: 9, daysSolved: 7 });
            // The hard path reads the normal counts as well, for the badge
            expect(mockNormalCounts).toHaveBeenCalledTimes(2);
            expect(mockHardCounts).toHaveBeenCalledTimes(1);
        });

        it("carries the 366 badge from the normal counts, also on the hard path", async () => {
            mockNormalCounts.mockResolvedValue([{ userId: mockUser.id, daysPlayed: 400, daysSolved: 366, daysPlayedWithHint: 0, daysSolvedWithHint: 0 }]);

            const normal = await server.inject({ method: "GET", url: "/api/hall-of-fame" });
            const hard = await server.inject({ method: "GET", url: "/api/hard/hall-of-fame" });

            expect(normal.json().users[0].solvedEveryDate).toBe(true);
            expect(hard.json().users[0]).toMatchObject({ daysSolved: 7, solvedEveryDate: true });
        });

        it("gives no badge for a player who solved fewer than every normal date", async () => {
            const hard = await server.inject({ method: "GET", url: "/api/hard/hall-of-fame" });
            expect(hard.json().users[0].solvedEveryDate).toBe(false);
        });

        it("reads the normal counts once on the normal path", async () => {
            await server.inject({ method: "GET", url: "/api/hall-of-fame" });
            expect(mockNormalCounts).toHaveBeenCalledTimes(1);
        });

        it("never sends the user id", async () => {
            const res = await server.inject({ method: "GET", url: "/api/hard/hall-of-fame" });
            expect(res.body).not.toContain(mockUser.id);
        });
    });
});
