import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { registerStaticRoutes } from "../../src/server/rest/staticRest";
import { loadStaticFiles } from "../../src/server/utils/resourceUtils";

describe("static file serving", () => {
    let root: string;
    let buildPath: string;
    const app = Fastify();

    beforeAll(async () => {
        root = await fs.mkdtemp(path.join(os.tmpdir(), "static-files-"));
        buildPath = path.join(root, "build");
        await fs.mkdir(path.join(buildPath, "assets"), { recursive: true });
        await fs.writeFile(path.join(root, "outside.json"), "{}");
        await fs.writeFile(path.join(buildPath, "assets", "app.js"), "app");
        await fs.writeFile(path.join(buildPath, "assets", "app.js.map"), "{}");

        registerStaticRoutes(app, await loadStaticFiles(buildPath));
    });

    afterAll(async () => {
        await app.close();
        await fs.rm(root, { recursive: true, force: true });
    });

    const status = async (url: string) => (await app.inject(url)).statusCode;

    it("serves a built file under its exact name", async () => {
        expect(await status("/client/assets/app.js")).toBe(200);
    });

    it.each([
        // Another spelling of a served file. One that is served can grow a cache without limit.
        // "%2f" is a slash that inject keeps. It resolves a literal "./" or "../" before the route sees it.
        "/client/assets/.%2fapp.js",
        "/client/assets//app.js",
        "/client/other%2f..%2fassets/app.js",
        // Outside the build folder
        "/client/..%2foutside.json",
        // Source maps
        "/client/assets/app.js.map",
        "/client/assets/app.js.map/"
    ])("returns 404 for %s", async (requestPath) => {
        expect(await status(requestPath)).toBe(404);
    });

    it("loads nothing when there is no build folder", async () => {
        expect((await loadStaticFiles(path.join(root, "missing"))).size).toBe(0);
    });
});
