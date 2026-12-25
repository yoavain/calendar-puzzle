import type { FastifyInstance } from "fastify";
import fs from "node:fs/promises";
import { buildTestServer } from "./helpers/buildTestServer";
import { mockUser } from "./helpers/fixtures";
import { registerAuthRoutes } from "../../../src/server/rest/authRest";
import { db } from "../../../src/server/db/connection";
import { easyPuzzleStats, hardPuzzleStats, hardStreakDays, userPuzzleStats, users } from "../../../src/server/db/schema";

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

jest.mock("@fastify/passport", () => ({
    __esModule: true,
    default: {
        authenticate: jest.fn(() => async () => { /* no-op: OAuth routes not tested */ })
    }
}));

jest.mock("../../../src/server/db/connection", () => ({
    db: {
        select: jest.fn()
    }
}));

// config is mocked so that config.ts (which uses import.meta.url) is not loaded
jest.mock("../../../src/server/config", () => ({
    config: {
        paths: {
            publicKey: "/test/public-key.pem"
        }
    }
}));

jest.mock("node:fs/promises");

// ---------------------------------------------------------------------------
// Typed references to mocks
// ---------------------------------------------------------------------------

const mockSelect = db.select as jest.Mock;
const mockFsAccess = fs.access as jest.Mock;
const mockFsReadFile = fs.readFile as jest.Mock;

/** Answer each select with the rows of the table it reads. */
const mockTables = (rows: Map<unknown, unknown[]>): void => {
    mockSelect.mockImplementation(() => ({
        from: (table: unknown) => ({ where: jest.fn().mockResolvedValue(rows.get(table) ?? []) })
    }));
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("authRest", () => {
    let unauthServer: FastifyInstance;
    let authServer: FastifyInstance;

    beforeAll(async () => {
        unauthServer = await buildTestServer(registerAuthRoutes);
        authServer = await buildTestServer(registerAuthRoutes, mockUser);
    });

    afterAll(async () => {
        await unauthServer.close();
        await authServer.close();
    });

    beforeEach(() => {
        jest.clearAllMocks();

        // Default: select returns no rows
        mockSelect.mockReturnValue({
            from: jest.fn().mockReturnValue({
                where: jest.fn().mockResolvedValue([])
            })
        });
    });

    // -----------------------------------------------------------------------
    // GET /api/auth/me
    // -----------------------------------------------------------------------

    describe("GET /api/auth/me", () => {
        it("returns { user: null } when not authenticated", async () => {
            const res = await unauthServer.inject({
                method: "GET",
                url: "/api/auth/me"
            });

            expect(res.statusCode).toBe(200);
            expect(res.json()).toEqual({
                user: null,
                accountDataAvailable: true,
                completedDates: [],
                playedDates: [],
                tokenBalance: 0,
                settings: {}
            });
        });

        it("returns user with empty arrays when authenticated and no history", async () => {
            const res = await authServer.inject({
                method: "GET",
                url: "/api/auth/me"
            });

            expect(res.statusCode).toBe(200);
            const body = res.json();
            expect(body.user).toMatchObject({ id: mockUser.id });
            expect(body.completedDates).toEqual([]);
            expect(body.playedDates).toEqual([]);
            expect(body).toMatchObject({ tokenBalance: 0, settings: {} });
        });

        it("returns correct completedDates / playedDates split from DB rows", async () => {
            mockSelect.mockReturnValue({
                from: jest.fn().mockReturnValue({
                    where: jest.fn().mockResolvedValue([
                        { month: 0, day: 1, firstCompletedAt: new Date("2024-01-01") },
                        { month: 0, day: 2, firstCompletedAt: null }, // played but not completed
                        { month: 1, day: 5, firstCompletedAt: new Date("2024-02-05") }
                    ])
                })
            });

            const res = await authServer.inject({
                method: "GET",
                url: "/api/auth/me"
            });

            expect(res.statusCode).toBe(200);
            const body = res.json();
            expect(body.completedDates).toHaveLength(2);
            expect(body.completedDates).toContainEqual({ month: 0, day: 1 });
            expect(body.completedDates).toContainEqual({ month: 1, day: 5 });
            expect(body.playedDates).toHaveLength(3);
        });

        it("returns the derived token balance and the stored settings", async () => {
            mockTables(new Map<unknown, unknown[]>([
                [userPuzzleStats, [
                    { month: 0, day: 1, firstCompletedAt: new Date("2024-01-01"), hintsUsed: 2 },
                    { month: 0, day: 2, firstCompletedAt: new Date("2024-01-02"), hintsUsed: 0 },
                    { month: 0, day: 3, firstCompletedAt: null, hintsUsed: 1 }
                ]],
                [users, [{ settings: { tokenIntroSeen: true } }]]
            ]));

            const res = await authServer.inject({ method: "GET", url: "/api/auth/me" });

            expect(res.statusCode).toBe(200);
            // 2 solved dates − 1 extra hint on Jan 1 = 1
            expect(res.json()).toMatchObject({ tokenBalance: 1, settings: { tokenIntroSeen: true } });
        });

        it("counts the hard mode stats in the one token balance", async () => {
            mockTables(new Map<unknown, unknown[]>([
                [userPuzzleStats, [{ month: 0, day: 1, firstCompletedAt: new Date("2024-01-01"), hintsUsed: 0 }]],
                [hardPuzzleStats, [
                    { firstCompletedAt: new Date("2024-01-02"), hintsUsed: 0 },
                    { firstCompletedAt: new Date("2024-01-03"), hintsUsed: 0 },
                    { firstCompletedAt: null, hintsUsed: 2 }
                ]]
            ]));

            const res = await authServer.inject({ method: "GET", url: "/api/auth/me" });

            // 3 solved puzzles - 1 extra hint in hard mode = 2. The dates stay those of the normal mode.
            expect(res.json()).toMatchObject({ tokenBalance: 2, completedDates: [{ month: 0, day: 1 }] });
            expect(res.json().playedDates).toHaveLength(1);
        });

        it("returns the hard puzzles and the streak days of the account, apart from the normal dates", async () => {
            mockTables(new Map<unknown, unknown[]>([
                [hardPuzzleStats, [
                    { month: 11, day: 5, weekday: 6, firstCompletedAt: new Date("2026-12-05"), hintsUsed: 0 },
                    { month: 0, day: 1, weekday: 4, firstCompletedAt: null, hintsUsed: 1 }
                ]],
                [hardStreakDays, [{ solvedOn: "2026-12-06" }, { solvedOn: "2026-12-05" }]]
            ]));

            const res = await authServer.inject({ method: "GET", url: "/api/auth/me" });

            expect(res.json().hard).toEqual({
                completed: [{ month: 11, day: 5, weekday: 6 }],
                played: [{ month: 11, day: 5, weekday: 6 }, { month: 0, day: 1, weekday: 4 }],
                streakDays: ["2026-12-05", "2026-12-06"]
            });
            expect(res.json().completedDates).toEqual([]);
        });

        it("returns the easy puzzles of the account, and counts their tokens in the one balance", async () => {
            mockTables(new Map<unknown, unknown[]>([
                [easyPuzzleStats, [
                    { day: 5, firstCompletedAt: new Date("2026-12-05"), hintsUsed: 0 },
                    { day: 31, firstCompletedAt: null, hintsUsed: 1 }
                ]]
            ]));

            const res = await authServer.inject({ method: "GET", url: "/api/auth/me" });

            expect(res.json()).toMatchObject({
                easy: { completed: [{ day: 5 }], played: [{ day: 5 }, { day: 31 }] },
                completedDates: [],
                tokenBalance: 1
            });
        });

        it("returns the identity alone when its query fails", async () => {
            mockSelect.mockReturnValue({
                from: jest.fn().mockReturnValue({
                    where: jest.fn().mockRejectedValue(new Error("Query read timeout"))
                })
            });

            const res = await authServer.inject({ method: "GET", url: "/api/auth/me" });

            expect(res.statusCode).toBe(200);
            expect(res.json()).toEqual({ user: mockUser, accountDataAvailable: false });
        });

        it("answers at once, without a query, after a failed user lookup", async () => {
            const server = await buildTestServer((app) => {
                app.addHook("preHandler", async (request) => {
                    request.databaseUnavailable = true;
                });
                registerAuthRoutes(app);
            }, mockUser);

            const res = await server.inject({ method: "GET", url: "/api/auth/me" });

            expect(res.json()).toEqual({ user: mockUser, accountDataAvailable: false });
            expect(mockSelect).not.toHaveBeenCalled();
            await server.close();
        });
    });

    // -----------------------------------------------------------------------
    // GET /api/auth/public-key
    // -----------------------------------------------------------------------

    describe("GET /api/auth/public-key", () => {
        it("returns 401 when not authenticated", async () => {
            const res = await unauthServer.inject({
                method: "GET",
                url: "/api/auth/public-key"
            });
            expect(res.statusCode).toBe(401);
        });

        it("returns 500 when the public key file is missing", async () => {
            mockFsAccess.mockRejectedValue(new Error("ENOENT"));

            const res = await authServer.inject({
                method: "GET",
                url: "/api/auth/public-key"
            });

            expect(res.statusCode).toBe(500);
            expect(res.json()).toMatchObject({ error: "Server encryption not configured" });
        });

        it("returns 200 with publicKey when the file exists", async () => {
            mockFsAccess.mockResolvedValue(undefined);
            mockFsReadFile.mockResolvedValue("-----BEGIN PUBLIC KEY-----\nMIIB...\n-----END PUBLIC KEY-----");

            const res = await authServer.inject({
                method: "GET",
                url: "/api/auth/public-key"
            });

            expect(res.statusCode).toBe(200);
            expect(res.json()).toMatchObject({ publicKey: expect.stringContaining("BEGIN PUBLIC KEY") });
        });
    });
});
