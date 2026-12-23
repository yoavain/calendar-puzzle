import type { CSSObject } from "@mui/material/styles";

/**
 * The wooden look of the board and the pieces.
 *
 * The grain is one grayscale tile that the browser draws once, at start-up. It goes into two CSS
 * custom properties on the root element, one for horizontal grain and one for vertical grain.
 * Every surface reads the tile with `var(--wood-grain-h)` and blends it over its own colour.
 * A custom property keeps the data URL out of the many generated style rules.
 */

const TILE_SIZE = 256;
/** How far the grain departs from neutral grey. A lower value gives a quieter grain. */
const GRAIN_CONTRAST = 0.5;
const GRAIN_VAR_H = "--wood-grain-h";
const GRAIN_VAR_V = "--wood-grain-v";
const FELT_VAR = "--felt-noise";

const smooth = (t: number): number => t * t * (3 - 2 * t);
const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** A repeatable pseudo random number in [0, 1) for a lattice point. */
const hash = (x: number, y: number, seed: number): number => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Value noise that repeats every `px` by `py` lattice cells, so the tile has no seam. */
const noise = (x: number, y: number, px: number, py: number, seed: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const at = (ix: number, iy: number): number => hash(mod(ix, px), mod(iy, py), seed);
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return top + (bottom - top) * fy;
};

/**
 * Grain value in [0, 1] at (u, v), both in [0, 1). The fibres run along u.
 * Soft rings bend around slow noise. Fine streaks run along the fibres.
 */
const grain = (u: number, v: number): number => {
    const warp = noise(u * 2, v * 3, 2, 3, 11) * 0.9 + noise(u * 5, v * 7, 5, 7, 23) * 0.3;
    const rings = Math.sin(2 * Math.PI * (v * 6 + warp * 1.5)) * 0.5 + 0.5;
    const streaks = noise(u * 9, v * 176, 9, 176, 37);
    const fibres = noise(u * 20, v * 96, 20, 96, 51);
    const pores = noise(u * 40, v * 200, 40, 200, 71) > 0.8 ? -0.3 : 0;
    const value = 0.5 + (rings - 0.5) * 0.35 + (streaks - 0.5) * 0.6 + (fibres - 0.5) * 0.3 + pores;
    return Math.min(1, Math.max(0, value));
};

/** The grayscale grain tile as one level (0 to 255) for each pixel, row by row. The fibres run along x when `alongX`. */
export const grainTileLevels = (alongX: boolean): Uint8Array => {
    const levels = new Uint8Array(TILE_SIZE * TILE_SIZE);
    for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
            const u = x / TILE_SIZE;
            const v = y / TILE_SIZE;
            levels[y * TILE_SIZE + x] = Math.round((0.5 + ((alongX ? grain(u, v) : grain(v, u)) - 0.5) * GRAIN_CONTRAST) * 255);
        }
    }
    return levels;
};

/** The grayscale cloth tile of the felt surfaces, as one level (0 to 255) for each pixel. */
const feltTileLevels = (): Uint8Array => {
    const levels = new Uint8Array(TILE_SIZE * TILE_SIZE);
    for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
            const value = 0.5 + (noise(x / 2, y / 2, 128, 128, 5) - 0.5) * 0.28 + (hash(x, y, 9) - 0.5) * 0.14;
            levels[y * TILE_SIZE + x] = Math.round(value * 255);
        }
    }
    return levels;
};

const drawTile = (levels: Uint8Array): string => {
    const canvas = document.createElement("canvas");
    canvas.width = TILE_SIZE;
    canvas.height = TILE_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
        return "";
    }
    const image = context.createImageData(TILE_SIZE, TILE_SIZE);
    levels.forEach((level, index) => {
        image.data.set([level, level, level, 255], index * 4);
    });
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
};

/** Draws the grain and felt tiles and publishes them on the root element. Call once, before the first render. */
export const installWoodGrain = (): void => {
    if (typeof document === "undefined") {
        return;
    }
    const root = document.documentElement;
    if (root.style.getPropertyValue(GRAIN_VAR_H)) {
        return;
    }
    const horizontal = drawTile(grainTileLevels(true));
    const vertical = drawTile(grainTileLevels(false));
    const felt = drawTile(feltTileLevels());
    if (horizontal && vertical && felt) {
        root.style.setProperty(GRAIN_VAR_H, `url("${horizontal}")`);
        root.style.setProperty(GRAIN_VAR_V, `url("${vertical}")`);
        root.style.setProperty(FELT_VAR, `url("${felt}")`);
    }
};

/** The grain layer. It is absent where the tile is not installed, so the surface stays a flat colour. */
export const woodGrain = (vertical = false): string => `var(${vertical ? GRAIN_VAR_V : GRAIN_VAR_H}, none)`;

/** The cloth layer. Like the grain, it is absent where the tile is not installed. */
export const feltNoise = (): string => `var(${FELT_VAR}, none)`;

/** Colours of the wooden board and of its tiles. Both themes use the same set: they are physical objects. */
export interface GameWoodTokens {
    plate: string;
    plateEdge: string;
    plateLight: string;
    ridge: string;
    recess: string;
    tile: string;
    tileText: string;
    dateTile: string;
    dateTileText: string;
    /** Focus, hover and drop marks on the board. Brass in both themes, so it shows on the dark tiles. */
    accent: string;
    /** The shaded side of a brass part: a peg or the inlay of the board. */
    accentEdge: string;
}

export const woodTokens: GameWoodTokens = {
    plate: "#4d3323",
    plateEdge: "#2f1c11",
    plateLight: "rgba(255, 226, 190, 0.28)",
    ridge: "#24160d",
    recess: "#1a1715",
    tile: "#2a2723",
    tileText: "#f2e0bd",
    dateTile: "#f6c32c",
    dateTileText: "#2a1d05",
    accent: "#e8c48a",
    accentEdge: "#7d5a2a"
};

/** Which sides of a piece cell touch another cell of the same piece. */
export interface WoodNeighbours {
    top: boolean;
    right: boolean;
    bottom: boolean;
    left: boolean;
}

/** Reads the neighbours of a cell through `has(dx, dy)`, which tells if the cell at that offset is part of the piece. */
export const woodNeighbours = (has: (dx: number, dy: number) => boolean): WoodNeighbours => ({
    top: has(0, -1),
    right: has(1, 0),
    bottom: has(0, 1),
    left: has(-1, 0)
});

/** The same key for a neighbour set, so a cell can ignore a render where its sides did not change. */
export const NO_NEIGHBOURS: WoodNeighbours = { top: false, right: false, bottom: false, left: false };

/** Radius of the rounded outer corner of a piece, in px. */
const PIECE_CORNER_RADIUS = 6;
/** The grain tile covers this many cells on a side. */
export const GRAIN_CELLS = 5;

/**
 * Style of one filled piece cell: the stain colour, the grain over it, a soft light from the top-left,
 * seams where the next cell of the piece starts, and rounded outer corners.
 *
 * The grain offset depends on the piece and on the cell position. The grain runs on across the cells of a piece
 * and each piece shows another part of the tile.
 *
 * @param color     Stain colour of the piece.
 * @param pieceId   Piece id. It picks the part of the tile.
 * @param x         Column of the cell, in cells.
 * @param y         Row of the cell, in cells.
 * @param cellSize  CSS size of one cell.
 * @param neighbours Sides that touch another cell of the same piece.
 * @param vertical  Grain runs top to bottom.
 */
export const woodPieceCell = (
    color: string,
    pieceId: number,
    x: number,
    y: number,
    cellSize: string,
    neighbours: WoodNeighbours = NO_NEIGHBOURS,
    vertical = false
): CSSObject => {
    const { top, right, bottom, left } = neighbours;
    const shadows: string[] = [];
    // Lit edges on the sides that face the light, shaded edges on the others. A seam shows between two cells.
    shadows.push(top ? "inset 0 1px 0 rgba(0,0,0,0.2)" : "inset 0 1px 0 rgba(255,255,255,0.32)");
    shadows.push(left ? "inset 1px 0 0 rgba(0,0,0,0.14)" : "inset 1px 0 0 rgba(255,255,255,0.2)");
    shadows.push(bottom ? "inset 0 -1px 0 rgba(0,0,0,0.2)" : "inset 0 -1px 0 rgba(0,0,0,0.38)");
    shadows.push(right ? "inset -1px 0 0 rgba(0,0,0,0.14)" : "inset -1px 0 0 rgba(0,0,0,0.3)");
    const round = (a: boolean, b: boolean): string | number => (a || b ? 0 : `${PIECE_CORNER_RADIUS}px`);
    const seedX = (pieceId * 1.7) % GRAIN_CELLS;
    const seedY = (pieceId * 2.9) % GRAIN_CELLS;
    return {
        backgroundColor: color,
        backgroundImage: `${woodGrain(vertical)}, linear-gradient(160deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 50%, rgba(0,0,0,0.12) 100%)`,
        backgroundBlendMode: "soft-light, normal",
        backgroundSize: `calc(${cellSize} * ${GRAIN_CELLS}) calc(${cellSize} * ${GRAIN_CELLS}), auto`,
        backgroundPosition: `calc(${cellSize} * ${-(seedX + x)}) calc(${cellSize} * ${-(seedY + y)}), 0 0`,
        borderTopLeftRadius: round(top, left),
        borderTopRightRadius: round(top, right),
        borderBottomRightRadius: round(bottom, right),
        borderBottomLeftRadius: round(bottom, left),
        boxShadow: shadows.join(", ")
    };
};

/**
 * The style of `woodPieceCell` as a `cssText` string. For the plain DOM drag images of the browser,
 * which are built outside React and outside the theme.
 */
export const woodPieceCellCss = (
    color: string,
    pieceId: number,
    x: number,
    y: number,
    cellSize: string,
    neighbours: WoodNeighbours,
    vertical: boolean
): string => Object.entries(woodPieceCell(color, pieceId, x, y, cellSize, neighbours, vertical))
    .map(([key, value]) => `${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}:${value}`)
    .join(";");

/** A grain tile on a flat colour. For surfaces that are not pieces, such as the board plate. */
export const woodSurface = (color: string, vertical = false): CSSObject => ({
    backgroundColor: color,
    backgroundImage: woodGrain(vertical),
    backgroundBlendMode: "soft-light",
    backgroundSize: "256px 256px"
});
