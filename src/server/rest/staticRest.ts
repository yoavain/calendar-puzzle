import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { StaticFile } from "../utils/resourceUtils.js";

export const registerStaticRoutes = (app: FastifyInstance, files: ReadonlyMap<string, StaticFile>): void => {
    const send = (reply: FastifyReply, name: string, cacheControl?: string) => {
        const file = files.get(name);
        if (!file) {
            return reply.code(404).send({ error: "Not found" });
        }
        if (cacheControl) {
            reply.header("Cache-Control", cacheControl);
        }
        return reply.type(file.contentType).send(file.content);
    };

    // Serve index.html for SPA routes. "no-cache" makes the browser revalidate on every load, so a deploy
    // shows at once. Do not use "no-store": it stops the back/forward cache when a session cookie changes.
    // The page holds no user data. The client reloads the user on "pageshow" after a cache restore.
    const serveIndexHtml = async (_request: FastifyRequest, reply: FastifyReply) => send(reply, "index.html", "no-cache");

    app.get("/", serveIndexHtml);
    app.get("/poster", serveIndexHtml);

    app.get("/favicon.ico", async (_request, reply) => send(reply, "favicon.ico"));
    app.get("/poster.png", async (_request, reply) => send(reply, "poster.png"));

    // Static assets have content hashes in filenames, safe to cache long-term
    app.get("/client/*", async (request, reply) =>
        send(reply, (request.params as { "*": string })["*"], "public, max-age=31536000, immutable"));
};
