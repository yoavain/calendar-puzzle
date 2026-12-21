/* eslint-disable no-console */
/**
 * Renders the 2.0 promo video: the wooden look, then hard mode, solving Sunday, Jan 1.
 * The first promo (scripts/generate-promo.ts) is a separate script and stays as it is.
 *
 *   npm run promo:2            -> promo/2.0-01-01-sun.mp4
 *   npm run promo:2 -- --page  -> only writes the page to promo/preview/promo-2.html, for the preview viewer
 *
 * The composition is scripts/promo/promo-2.html. This script fills in the real game data (the piece shapes,
 * the colours, the board cells of both modes and a solution of each) and renders every frame in headless
 * Chromium with motion blur. The length of the video comes from the page (window.DURATION).
 * The sound is the page's sound effects over an edit of scripts/promo/promo-2-music.flac (see promo/soundtrack.ts).
 *
 * Needs ffmpeg on PATH and Playwright's Chromium. PROMO_GPU=true (in .env) draws on the GPU.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { getTransformedShape } from "../src/common/gameLogic";
import { initializeBoard, initializePieces } from "../src/common/initialize";
import { HARD_MODE } from "../src/common/modes/hard";
import { NORMAL_MODE } from "../src/common/modes/normal";
import type { ModeDefinition } from "../src/common/modes/types";
import { getPieceShape, type PieceId } from "../src/common/pieceData";
import { findSolution } from "../src/common/puzzleSolver";
import { findFirstSolution } from "../src/common/solver/firstSolution";
import type { Piece, PuzzleDate } from "../src/common/types";
import { PIECE_COLORS } from "../src/client/utils/pieceColors";
import { GRAIN_CELLS, grainTileLevels, woodTokens } from "../src/client/theme/wood";
import { decodeTrack, MASTER_FILTER, mixSoundtrack } from "./promo/soundtrack";

const FPS = 60;
const WIDTH = 1920;
const HEIGHT = 1080;
const MOTION_BLUR_SAMPLES = 5;
// Without these, headless Chromium draws the canvas on SwiftShader (a CPU emulation of a GPU).
const GPU_ARGS = ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE = path.join(ROOT, "scripts", "promo", "promo-2.html");
const MUSIC = path.join(ROOT, "scripts", "promo", "promo-2-music.flac");
const ASSETS_DIR = path.join(ROOT, "src", "client", "assets");
const OUTPUT_DIR = path.join(ROOT, "promo");
const PREVIEW_DIR = path.join(OUTPUT_DIR, "preview");

/** The puzzle of the video: Sunday, Jan 1. */
const NORMAL_DATE: PuzzleDate = { month: 0, day: 1 };
const HARD_PUZZLE = { mode: "hard", month: 0, day: 1, weekday: 0 } as const;

/** Globals that promo-2.html exposes to this script. */
interface PromoPage {
    READY: Promise<boolean>;
    DURATION: number;
    CUES: { drop: number };
    EVENTS: unknown[];
    captureFrame: (t: number, sub: number) => string;
    synthesizeAudio: (events: unknown[]) => string;
}

interface SolvedPiece {
    id: number;
    rotation: number;
    flipH: boolean;
    flipV: boolean;
    cells: [number, number][];
}

/** Each piece's pose and the board cells it covers. Throws unless every piece of the mode is on the board. */
const describe = (mode: ModeDefinition, pieces: Piece[] | null): SolvedPiece[] => {
    if (pieces?.length !== mode.pieceIds.length) {
        throw new Error(`No full solution for the ${mode.id} mode.`);
    }
    return pieces.map(piece => {
        if (!piece.position) {
            throw new Error(`Piece ${piece.id} is not on the board in the ${mode.id} solution.`);
        }
        const { x: px, y: py } = piece.position;
        const cells: [number, number][] = [];
        getTransformedShape(piece).forEach((row, y) => row.forEach((filled, x) => {
            if (filled) {
                cells.push([px + x, py + y]);
            }
        }));
        return { id: piece.id, rotation: piece.rotation, flipH: piece.isFlippedH, flipV: piece.isFlippedV, cells };
    });
};

/** Checks that the pieces cover every playable cell once, and the cells of the puzzle not at all. */
const assertCovers = (mode: ModeDefinition, solution: SolvedPiece[], marked: [number, number][]): void => {
    const used = new Map<string, number>();
    solution.forEach(piece => piece.cells.forEach(([x, y]) => used.set(`${x},${y}`, (used.get(`${x},${y}`) ?? 0) + 1)));
    const free = mode.cells.filter(cell => !marked.some(([x, y]) => x === cell.x && y === cell.y));
    const bad = free.filter(cell => used.get(`${cell.x},${cell.y}`) !== 1).length + marked.filter(([x, y]) => used.has(`${x},${y}`)).length;
    if (bad > 0 || used.size !== free.length) {
        throw new Error(`The ${mode.id} solution does not cover the board once.`);
    }
};

const cellOf = (mode: ModeDefinition, kind: string, value: number): [number, number] => {
    const cell = mode.cells.find(c => c.kind === kind && c.value === value);
    if (!cell) {
        throw new Error(`No ${kind} cell ${value} in the ${mode.id} mode.`);
    }
    return [cell.x, cell.y];
};

/** The real game data that the page draws. */
const buildData = (): unknown => {
    const normal = describe(NORMAL_MODE, findSolution(initializeBoard(NORMAL_DATE), initializePieces(), NORMAL_DATE)?.pieces ?? null);
    const hard = describe(HARD_MODE, findFirstSolution(HARD_MODE, HARD_PUZZLE));
    assertCovers(NORMAL_MODE, normal, [cellOf(NORMAL_MODE, "month", NORMAL_DATE.month), cellOf(NORMAL_MODE, "day", NORMAL_DATE.day)]);
    assertCovers(HARD_MODE, hard, [cellOf(HARD_MODE, "month", HARD_PUZZLE.month), cellOf(HARD_MODE, "day", HARD_PUZZLE.day), cellOf(HARD_MODE, "weekday", HARD_PUZZLE.weekday)]);

    const board = (mode: ModeDefinition) => ({ width: mode.width, height: mode.height, cells: mode.cells });
    const shapes: Record<number, number[][]> = {};
    for (const id of Object.keys(PIECE_COLORS).map(Number)) {
        shapes[id] = getPieceShape(id as PieceId).map(row => row.map(filled => (filled ? 1 : 0)));
    }
    return {
        shapes,
        colors: PIECE_COLORS,
        // The wood look of the app: its tokens and its own grain tile, so the video cannot drift from it.
        wood: { tokens: woodTokens, grainCells: GRAIN_CELLS, grainH: Buffer.from(grainTileLevels(true)).toString("base64") },
        boards: { normal: board(NORMAL_MODE), hard: board(HARD_MODE) },
        solutions: { normal, hard },
        dates: { normal: NORMAL_DATE, hard: { month: HARD_PUZZLE.month, day: HARD_PUZZLE.day, weekday: HARD_PUZZLE.weekday } }
    };
};

const dataUri = (file: string): string =>
    "data:image/png;base64," + fs.readFileSync(path.join(ASSETS_DIR, file)).toString("base64");

/** Writes the template with the data and the wordmark images filled in. */
const buildPage = (file: string, built: string): void => {
    const values: Record<string, string> = {
        __CAL__: dataUri("CALENDAR.png"),
        __PUZ__: dataUri("PUZZLE.png"),
        __DATA__: JSON.stringify(buildData()),
        __BUILT__: built
    };
    let html = fs.readFileSync(TEMPLATE, "utf8");
    for (const [key, value] of Object.entries(values)) {
        if (!html.includes(key)) {
            throw new Error(`Placeholder ${key} is missing from ${TEMPLATE}.`);
        }
        html = html.replace(key, () => value);
    }
    fs.writeFileSync(file, html);
};

const runFfmpeg = (args: string[]): void => {
    const result = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
    if (result.error || result.status !== 0) {
        throw new Error(`ffmpeg failed: ${result.error?.message ?? `exit code ${result.status}`}`);
    }
};

const assertFfmpeg = (): void => {
    if (spawnSync("ffmpeg", ["-version"]).error) {
        throw new Error("ffmpeg was not found on PATH.");
    }
};

const render = async (pageFile: string, workDir: string, outFile: string, useGpu: boolean): Promise<void> => {
    const browser = await chromium.launch({ args: useGpu ? GPU_ARGS : [] });
    try {
        const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
        page.on("pageerror", err => console.error("Page error:", err));
        await page.goto(pathToFileURL(pageFile).href);
        await page.evaluate(() => (window as unknown as PromoPage).READY);
        const duration = await page.evaluate(() => (window as unknown as PromoPage).DURATION);

        // Soundtrack: the effects are synthesized in the page from the renderer's cue sheet, then laid over the music.
        const flip = await page.evaluate(() => (window as unknown as PromoPage).CUES.drop);
        const wavBase64 = await page.evaluate(() => {
            const promo = window as unknown as PromoPage;
            return promo.synthesizeAudio(promo.EVENTS);
        });
        const mixWav = path.join(workDir, "audio.wav");
        fs.writeFileSync(mixWav, mixSoundtrack(decodeTrack(MUSIC), Buffer.from(wavBase64, "base64"), flip, duration));

        const encoder = spawn("ffmpeg", [
            "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${WIDTH}x${HEIGHT}`, "-framerate", String(FPS), "-i", "-",
            "-i", mixWav,
            "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-profile:v", "high",
            "-af", MASTER_FILTER, "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart",
            "-f", "mp4", outFile
        ], { stdio: ["pipe", "inherit", "inherit"] });
        const encoded = new Promise<number | null>((resolve, reject) => {
            encoder.on("error", reject);
            encoder.on("close", resolve);
        });

        const frames = Math.round(FPS * duration);
        console.log(`Rendering ${frames} frames (${duration} s) on the ${useGpu ? "GPU (PROMO_GPU=true)" : "CPU"}...`);
        const started = Date.now();
        /* eslint-disable no-await-in-loop -- frames render one at a time, in order, into the encoder pipe */
        for (let i = 0; i < frames; i++) {
            const rgb = await page.evaluate(([t, sub]) => (window as unknown as PromoPage).captureFrame(t, sub), [i / FPS, MOTION_BLUR_SAMPLES]);
            if (!encoder.stdin.write(Buffer.from(rgb, "base64"))) {
                await new Promise<void>(resolve => {
                    encoder.stdin.once("drain", () => resolve());
                });
            }
            if (i % FPS === FPS - 1) {
                const elapsed = (Date.now() - started) / 1000;
                const eta = elapsed / (i + 1) * (frames - i - 1);
                console.log(`  ${i + 1}/${frames} frames, about ${Math.ceil(eta / 60)} min left`);
            }
        }
        /* eslint-enable no-await-in-loop */
        encoder.stdin.end();
        const code = await encoded;
        if (code !== 0) {
            throw new Error(`ffmpeg encoding failed with exit code ${code}.`);
        }
    }
    finally {
        await browser.close();
    }
};

const main = async (): Promise<void> => {
    if (process.argv.includes("--page")) {
        fs.mkdirSync(PREVIEW_DIR, { recursive: true });
        const file = path.join(PREVIEW_DIR, "promo-2.html");
        buildPage(file, new Date().toLocaleTimeString("en-GB"));
        console.log(`Page written: ${path.relative(ROOT, file)}`);
        return;
    }
    assertFfmpeg();
    const useGpu = process.env.PROMO_GPU === "true";
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "calendar-puzzle-promo2-"));
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const outFile = path.join(OUTPUT_DIR, "2.0-01-01-sun.mp4");
    const partFile = path.join(OUTPUT_DIR, ".2.0-01-01-sun.partial.mp4");
    try {
        const pageFile = path.join(workDir, "promo-2.html");
        buildPage(pageFile, "");
        await render(pageFile, workDir, partFile, useGpu);
        fs.renameSync(partFile, outFile);
        console.log(`Done: ${path.relative(ROOT, outFile)}`);
    }
    finally {
        fs.rmSync(partFile, { force: true });
        fs.rmSync(workDir, { recursive: true, force: true });
    }
};

main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
});
