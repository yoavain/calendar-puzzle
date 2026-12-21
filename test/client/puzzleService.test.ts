/**
 * @jest-environment jsdom
 */
import { getHint, getHintState, HintRequestError, recordCompletion, saveUserSettings } from "../../src/client/service/puzzleService";
import type { Piece } from "../../src/common/types";

jest.mock("../../src/client/service/logService", () => ({ logToServer: jest.fn() }));

const piece: Piece = { id: 1, position: { x: 0, y: 0 }, isFlippedH: false, isFlippedV: false, rotation: 0 };

const json = (status: number, body: unknown) =>
    ({ ok: status < 400, status, statusText: "", json: async () => body }) as Response;

let routes: Record<string, () => Response>;
const fetchMock = jest.fn(async (url: string) => {
    if (url.includes("/api/auth/public-key")) {
        return json(200, { publicKey: "" }); // falsy key: requests go unencrypted
    }
    if (url.includes("/api/auth/csrf-token")) {
        return json(200, { csrfToken: "csrf" });
    }
    const handler = routes[url];
    if (!handler) {
        throw new Error(`unexpected fetch ${url}`);
    }
    return handler();
});

beforeEach(() => {
    routes = {};
    fetchMock.mockClear();
    global.fetch = fetchMock as unknown as typeof fetch;
});

const bodyOf = (url: string) => {
    const call = fetchMock.mock.calls.find(([u]) => u === url) as unknown as [string, RequestInit];
    return JSON.parse(call[1].body as string);
};

describe("getHint", () => {
    it("sends the hint number and returns pieces and balance", async () => {
        routes["/api/hint"] = () => json(200, { pieces: [piece], tokenBalance: 3 });

        await expect(getHint({ mode: "normal", month: 0, day: 1 }, 2)).resolves.toEqual({ pieces: [piece], tokenBalance: 3 });
        expect(bodyOf("/api/hint")).toEqual({ month: 0, day: 1, hintNumber: 2 });
    });

    it("throws HintRequestError with the code and balance on 409", async () => {
        routes["/api/hint"] = () => json(409, { error: "No hint tokens left.", code: "NO_TOKENS", tokenBalance: 0 });

        const error = await getHint({ mode: "normal", month: 0, day: 1 }, 2).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(HintRequestError);
        expect(error).toMatchObject({ message: "No hint tokens left.", code: "NO_TOKENS", tokenBalance: 0 });
    });

    it("marks a rate-limited request with status 429", async () => {
        routes["/api/hint"] = () => json(429, { statusCode: 429, error: "Too Many Requests", message: "Rate limit exceeded, retry in 1 minute" });

        const error = await getHint({ mode: "normal", month: 0, day: 1 }, 3).catch((e: unknown) => e);
        expect(error).toMatchObject({ code: null, status: 429 });
    });

    it("throws HintRequestError with a null code on 500", async () => {
        routes["/api/hint"] = () => json(500, { error: "boom" });

        const error = await getHint({ mode: "normal", month: 0, day: 1 }, 1).catch((e: unknown) => e);
        expect(error).toMatchObject({ message: "boom", code: null, tokenBalance: null });
    });
});

describe("getHintState", () => {
    it("returns every used hint", async () => {
        routes["/api/hint/01-01/state"] = () => json(200, { pieces: [piece, piece] });
        await expect(getHintState({ mode: "normal", month: 0, day: 1 })).resolves.toHaveLength(2);
    });

    it("throws on failure, so an error never reads as \"no hints\"", async () => {
        routes["/api/hint/01-01/state"] = () => json(500, { error: "x" });
        await expect(getHintState({ mode: "normal", month: 0, day: 1 })).rejects.toThrow();
    });
});

describe("recordCompletion", () => {
    it("reports whether the server granted a token", async () => {
        routes["/api/stats/complete"] = () => json(200, { success: true, tokenGranted: true });
        await expect(recordCompletion({ mode: "normal", month: 0, day: 1 }, [piece], "u1")).resolves.toEqual({ outcome: "saved", tokenGranted: true, streakDayAdded: false });
    });

    it.each([
        [400, "rejected"],
        [401, "signed-out"],
        [403, "failed"],
        [409, "failed"],
        [429, "failed"],
        [503, "failed"]
    ])("reads a %i answer as %s, without a token", async (status, outcome) => {
        routes["/api/stats/complete"] = () => json(status, { error: "no" });
        await expect(recordCompletion({ mode: "normal", month: 0, day: 1 }, [piece], "u1")).resolves.toEqual({ outcome, tokenGranted: false, streakDayAdded: false });
    });

    it("names the user of the save, and signals a login that is another account", async () => {
        const onUserChanged = jest.fn();
        window.addEventListener("app:user-changed", onUserChanged);
        routes["/api/stats/complete"] = () => json(409, { error: "Signed in as another account" });

        await recordCompletion({ mode: "normal", month: 0, day: 1 }, [piece], "u1");

        const [, options] = fetchMock.mock.calls.find(([url]) => url === "/api/stats/complete") as unknown as [string, RequestInit];
        expect(options.headers).toMatchObject({ "x-expected-user": "u1" });
        expect(onUserChanged).toHaveBeenCalledTimes(1);
        window.removeEventListener("app:user-changed", onUserChanged);
    });

    it("signals a server failure on a 5xx answer only", async () => {
        const onFailure = jest.fn();
        window.addEventListener("app:server-failure", onFailure);

        routes["/api/stats/complete"] = () => json(400, { error: "no" });
        await recordCompletion({ mode: "normal", month: 0, day: 1 }, [piece], "u1");
        expect(onFailure).not.toHaveBeenCalled();

        routes["/api/stats/complete"] = () => json(503, { error: "no" });
        await recordCompletion({ mode: "normal", month: 0, day: 1 }, [piece], "u1");
        expect(onFailure).toHaveBeenCalledTimes(1);

        window.removeEventListener("app:server-failure", onFailure);
    });
});

describe("the hard mode", () => {
    const SAT_DEC_5 = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;

    it("asks the hard hint path, with the weekday in the body", async () => {
        routes["/api/hard/hint"] = () => json(200, { pieces: [piece], tokenBalance: 3 });

        await getHint(SAT_DEC_5, 2);

        expect(bodyOf("/api/hard/hint")).toEqual({ month: 11, day: 5, weekday: 6, hintNumber: 2 });
    });

    it("reads the hint state from the path of the puzzle key", async () => {
        routes["/api/hard/hint/12-05-6/state"] = () => json(200, { pieces: [piece] });

        await expect(getHintState(SAT_DEC_5)).resolves.toHaveLength(1);
    });

    it("sends the weekday and the solve date with a completion", async () => {
        routes["/api/hard/stats/complete"] = () => json(200, { success: true, tokenGranted: false });

        await recordCompletion(SAT_DEC_5, [piece], "u1", "2026-12-05");

        expect(bodyOf("/api/hard/stats/complete")).toEqual({ month: 11, day: 5, weekday: 6, pieces: [piece], solvedOn: "2026-12-05" });
    });

    it("reports that the server added a streak day", async () => {
        routes["/api/hard/stats/complete"] = () => json(200, { success: true, tokenGranted: false, streakDayAdded: true });

        await expect(recordCompletion(SAT_DEC_5, [piece], "u1", "2026-12-05"))
            .resolves.toEqual({ outcome: "saved", tokenGranted: false, streakDayAdded: true });
    });

    it("sends no solve date when there is none", async () => {
        routes["/api/stats/complete"] = () => json(200, { success: true, tokenGranted: true });

        await recordCompletion({ mode: "normal", month: 0, day: 1 }, [piece], "u1");

        expect(bodyOf("/api/stats/complete")).toEqual({ month: 0, day: 1, pieces: [piece] });
    });
});

describe("saveUserSettings", () => {
    it("PATCHes the partial settings and returns the merged result", async () => {
        routes["/api/user/settings"] = () => json(200, { settings: { tokenIntroSeen: true, skipTokenConfirm: true } });

        await expect(saveUserSettings({ skipTokenConfirm: true })).resolves.toEqual({ tokenIntroSeen: true, skipTokenConfirm: true });
        expect(bodyOf("/api/user/settings")).toEqual({ skipTokenConfirm: true });
    });
});
