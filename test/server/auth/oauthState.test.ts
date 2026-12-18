/**
 * Google sign-in must tie the callback to the browser that started it (login CSRF).
 * Jest cannot load the real passport plugins, so the registered strategy is driven directly.
 * The session is real: a change that secure-session does not see never reaches the cookie.
 */
import Fastify from "fastify";
import fastifySecureSession from "@fastify/secure-session";
import fastifyPassport from "@fastify/passport";
import { setupPassport } from "../../../src/server/auth/passport";

jest.mock("@fastify/passport", () => ({
    __esModule: true,
    default: { use: jest.fn(), registerUserSerializer: jest.fn(), registerUserDeserializer: jest.fn() }
}));

// secure-session registers the cookie plugin, which Jest cannot load. Encode and decode do not use it.
jest.mock("@fastify/cookie", () => (_app: unknown, _options: unknown, done: () => void) => done());

jest.mock("../../../src/server/db/connection", () => ({ db: {} }));

jest.mock("../../../src/server/config", () => ({
    config: { google: { clientId: "id", clientSecret: "secret" } }
}));

const app = Fastify();

type Outcome = { redirect?: string; status?: number };

/** One request. Like secure-session's onSend, it issues a new cookie only for a changed session. */
const run = async (cookie?: string, query: Record<string, string> = {}): Promise<Outcome & { cookie?: string }> => {
    const session = (cookie && app.decodeSecureSession(cookie)) || app.createSecureSession({});
    const request = { query, session, url: "/auth/google", headers: { host: "game.test" }, connection: { encrypted: true } };

    const outcome = await new Promise<Outcome>((resolve, reject) => {
        const strategy = (fastifyPassport.use as jest.Mock).mock.calls[0][1];
        strategy._oauth2.getOAuthAccessToken = () => resolve({});
        strategy.redirect = (redirect: string) => resolve({ redirect });
        strategy.fail = (_info: unknown, status: number) => resolve({ status });
        strategy.error = reject;
        strategy.authenticate(request, {});
    });

    return { ...outcome, cookie: session.changed ? app.encodeSecureSession(session) : cookie };
};

const signIn = async (cookie?: string) => {
    const result = await run(cookie);
    const state = new URL(result.redirect as string).searchParams.get("state") as string;
    expect(state).toBeTruthy();
    return { state, cookie: result.cookie };
};

const callback = (cookie: string | undefined, state: string) => run(cookie, { code: "code", state });

// An accepted callback goes on to the token request
const accepted = (outcome: Outcome) => outcome.status === undefined && outcome.redirect === undefined;

describe("Google sign-in state", () => {
    beforeAll(async () => {
        await app.register(fastifySecureSession, { key: Buffer.alloc(32, 1) });
        await app.ready();
        setupPassport();
    });

    afterAll(async () => {
        await app.close();
    });

    it("refuses a callback without the matching state", async () => {
        const { state, cookie } = await signIn();

        await expect(callback(undefined, state)).resolves.toMatchObject({ status: 403 });
        await expect(callback(cookie, "other")).resolves.toMatchObject({ status: 403 });
    });

    it("accepts only the newest state after an abandoned sign-in", async () => {
        const first = await signIn();
        const second = await signIn(first.cookie);

        expect(accepted(await callback(second.cookie, second.state))).toBe(true);
        await expect(callback(second.cookie, first.state)).resolves.toMatchObject({ status: 403 });
    });

    it("accepts a state only once", async () => {
        const { state, cookie } = await signIn();
        const used = await callback(cookie, state);
        expect(accepted(used)).toBe(true);

        await expect(callback(used.cookie, state)).resolves.toMatchObject({ status: 403 });
    });
});
