/**
 * Google sign-in must tie the callback to the browser that started it (login CSRF).
 * Jest cannot load the real passport plugins, so the registered strategy is driven directly.
 */
import fastifyPassport from "@fastify/passport";
import { setupPassport } from "../../../src/server/auth/passport";

jest.mock("@fastify/passport", () => ({
    __esModule: true,
    default: { use: jest.fn(), registerUserSerializer: jest.fn(), registerUserDeserializer: jest.fn() }
}));

jest.mock("../../../src/server/db/connection", () => ({ db: {} }));

jest.mock("../../../src/server/config", () => ({
    config: { google: { clientId: "id", clientSecret: "secret" } }
}));

const request = (session: object, query: Record<string, string> = {}) =>
    ({ query, session, url: "/auth/google", headers: { host: "game.test" }, connection: { encrypted: true } });

const run = (session: object, query?: Record<string, string>) => new Promise<{ redirect?: string; status?: number }>((resolve) => {
    const strategy = (fastifyPassport.use as jest.Mock).mock.calls[0][1];
    strategy._oauth2.getOAuthAccessToken = () => resolve({});
    strategy.redirect = (redirect: string) => resolve({ redirect });
    strategy.fail = (_info: unknown, status: number) => resolve({ status });
    strategy.authenticate(request(session, query), {});
});

describe("Google sign-in state", () => {
    beforeAll(() => {
        setupPassport();
    });

    it("sends a state to Google and refuses a callback without the matching one", async () => {
        const session = {};
        const { redirect } = await run(session);
        const state = new URL(redirect as string).searchParams.get("state") as string;
        expect(state).toBeTruthy();

        await expect(run({}, { code: "code", state })).resolves.toEqual({ status: 403 });
        await expect(run(session, { code: "code", state: "other" })).resolves.toEqual({ status: 403 });
    });
});
