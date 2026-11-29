import path from "node:path";
import fs from "node:fs/promises";
import type { Dirent } from "node:fs";
import type { FastifyBaseLogger } from "fastify";

export interface StaticFile {
    content: Buffer;
    contentType: string;
}

const getMimeType = (extension: string): string | null => {
    switch (extension) {
        case ".html": return "text/html";
        case ".ico": return "image/x-icon";
        case ".png": return "image/png";
        case ".svg": return "image/svg+xml";
        case ".webp": return "image/webp";
        case ".js": return "application/javascript";
        case ".css": return "text/css";
        case ".json": return "application/json";
        case ".woff": return "font/woff";
        case ".woff2": return "font/woff2";
        default:
            return null;
    }
};

/**
 * Reads every servable file under basePath into memory, keyed on its relative path with "/" separators.
 * A request is then an exact lookup in this table. Do not read a file for a request: request text must not
 * reach the filesystem, and the table must not grow after startup.
 * Source maps have no MIME type here, so the server never serves them. Symbolic links are skipped.
 * A missing basePath gives an empty table, because the dev server can run before the first build.
 */
export const loadStaticFiles = async (basePath: string, log?: FastifyBaseLogger): Promise<ReadonlyMap<string, StaticFile>> => {
    const files = new Map<string, StaticFile>();

    let entries: Dirent[];
    try {
        entries = await fs.readdir(basePath, { recursive: true, withFileTypes: true });
    }
    catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            throw error;
        }
        log?.warn({ basePath }, "No client build, so no static files to serve");
        return files;
    }

    for (const entry of entries) {
        if (!entry.isFile()) {
            continue;
        }

        const fullPath = path.join(entry.parentPath, entry.name);
        const relativePath = path.relative(basePath, fullPath).split(path.sep).join("/");
        const contentType = getMimeType(path.extname(entry.name).toLowerCase());
        if (contentType === null) {
            log?.warn({ path: relativePath }, "Unsupported file type — not serving");
            continue;
        }

        files.set(relativePath, { content: await fs.readFile(fullPath), contentType });
    }

    return files;
};
