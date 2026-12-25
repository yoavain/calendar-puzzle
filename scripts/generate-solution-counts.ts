/* eslint-disable no-console */
/**
 * Counts every solution of every puzzle and writes `src/common/difficulty/solutionCounts.ts`.
 * Run it again only when a board or a piece changes: `npm run generate:solution-counts`. It takes about a minute.
 *
 * One search covers all puzzles of a mode. It fills the lowest empty cell with a piece, or leaves the cell open.
 * One cell of each kind (month, day, weekday) stays open, and these cells name the puzzle.
 * The orientations of a piece are unique shapes, so a symmetric piece counts once.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { DAYS_IN_MONTH, WEEKDAYS } from "../src/common/consts";
import { getTransformedShape } from "../src/common/gameLogic";
import { initializeModePieces } from "../src/common/initialize";
import { MODES } from "../src/common/modes/index";
import type { CellKind, ModeDefinition } from "../src/common/modes/types";
import { uniqueTransformations } from "../src/common/solver/placements";

const OUTPUT = path.resolve(import.meta.dirname, "../src/common/difficulty/solutionCounts.ts");
/** One guard column, so a shift never wraps to the next row. The board is two 32-bit halves of 4 rows. */
const STRIDE = 8;
const HALF_BITS = 32;
const KINDS: readonly CellKind[] = ["month", "day", "weekday"];
const VALUES_PER_KIND = 32;

interface Placement { lo: number; hi: number; piece: number }

const lowestBit = (value: number): number => 31 - Math.clz32(value & -value);

const popcount = (value: number): number => {
    let count = 0;
    for (let rest = value; rest !== 0; rest &= rest - 1) {
        count++;
    }
    return count;
};

/** Number of solutions by open cells: month + 32 * day + 1024 * weekday. On a board without months, the day comes first. */
const countSolutions = (mode: ModeDefinition): Map<number, number> => {
    const cellAt = new Map(mode.cells.map(cell => [cell.y * STRIDE + cell.x, cell]));
    const mask = (bits: number[]) => bits.reduce(
        ([lo, hi], bit) => (bit < HALF_BITS ? [lo | (1 << bit), hi] : [lo, hi | (1 << (bit - HALF_BITS))]), [0, 0]
    );
    const [boardLo, boardHi] = mask([...cellAt.keys()]);
    const kinds = KINDS.filter(kind => mode.cells.some(cell => cell.kind === kind));
    const kindMasks = kinds.map(kind => mask([...cellAt].filter(([, cell]) => cell.kind === kind).map(([bit]) => bit)));

    const pieces = initializeModePieces(mode);
    const sizes = pieces.map(piece => getTransformedShape(piece).flat().filter(Boolean).length);
    const placements: Placement[][] = Array.from({ length: STRIDE * STRIDE }, () => []);
    pieces.forEach((piece, index) => {
        for (const transformation of uniqueTransformations(piece)) {
            const shape = getTransformedShape({ ...piece, ...transformation });
            const filled = shape.flatMap((row, y) => row.flatMap((isFilled, x) => (isFilled ? [{ x, y }] : [])));
            for (let top = 0; top + shape.length <= mode.height; top++) {
                for (let left = 0; left + shape[0].length <= mode.width; left++) {
                    const bits = filled.map(({ x, y }) => (top + y) * STRIDE + left + x);
                    if (bits.every(bit => cellAt.has(bit))) {
                        const [lo, hi] = mask(bits);
                        placements[Math.min(...bits)].push({ lo, hi, piece: index });
                    }
                }
            }
        }
    });

    // sums[unused pieces][n] is 1 when some of the unused pieces cover exactly n cells
    const sums = Array.from({ length: 1 << pieces.length }, (_, unused) => {
        const table = new Uint8Array(STRIDE * STRIDE + 1);
        table[0] = 1;
        sizes.forEach((size, index) => {
            if (unused & (1 << index)) {
                for (let n = table.length - 1; n >= size; n--) {
                    table[n] |= table[n - size];
                }
            }
        });
        return table;
    });

    /** False when the unused pieces cannot fill some empty region. */
    const regionsFit = (emptyLo: number, emptyHi: number, unused: number, openKinds: number): boolean => {
        let restLo = emptyLo;
        let restHi = emptyHi;
        while (restLo | restHi) {
            let lo = restLo & -restLo;
            let hi = lo ? 0 : restHi & -restHi;
            for (;;) {
                const nextLo = (lo | (lo << 1) | (lo >>> 1) | (lo << 8) | (lo >>> 8) | (hi << 24)) & restLo;
                const nextHi = (hi | (hi << 1) | (hi >>> 1) | (hi << 8) | (hi >>> 8) | (lo >>> 24)) & restHi;
                if (nextLo === lo && nextHi === hi) {
                    break;
                }
                lo = nextLo;
                hi = nextHi;
            }
            const size = popcount(lo) + popcount(hi);
            // The region can hold some of the cells that stay open
            let fits = sums[unused][size] === 1;
            let open = 0;
            for (let kind = 0; kind < kinds.length && !fits; kind++) {
                if ((openKinds & (1 << kind)) && ((lo & kindMasks[kind][0]) | (hi & kindMasks[kind][1]))) {
                    open++;
                    fits = size >= open && sums[unused][size - open] === 1;
                }
            }
            if (!fits) {
                return false;
            }
            restLo &= ~lo;
            restHi &= ~hi;
        }
        return true;
    };

    const counts = new Map<number, number>();
    const search = (emptyLo: number, emptyHi: number, unused: number, openKinds: number, key: number): void => {
        if (!(emptyLo | emptyHi)) {
            if (!unused && !openKinds) {
                counts.set(key, (counts.get(key) ?? 0) + 1);
            }
            return;
        }
        const bit = emptyLo ? lowestBit(emptyLo) : HALF_BITS + lowestBit(emptyHi);
        for (const { lo, hi, piece } of placements[bit]) {
            if ((unused & (1 << piece)) && (lo & emptyLo) === lo && (hi & emptyHi) === hi) {
                const nextUnused = unused & ~(1 << piece);
                if (regionsFit(emptyLo & ~lo, emptyHi & ~hi, nextUnused, openKinds)) {
                    search(emptyLo & ~lo, emptyHi & ~hi, nextUnused, openKinds, key);
                }
            }
        }
        const cell = cellAt.get(bit)!;
        const kind = kinds.indexOf(cell.kind);
        if (openKinds & (1 << kind)) {
            const [lo, hi] = mask([bit]);
            search(emptyLo & ~lo, emptyHi & ~hi, unused, openKinds & ~(1 << kind), key + cell.value * VALUES_PER_KIND ** kind);
        }
    };
    search(boardLo, boardHi, (1 << pieces.length) - 1, (1 << kinds.length) - 1, 0);
    return counts;
};

/** The counts by date, and by weekday when the mode has weekdays. */
const listCounts = (mode: ModeDefinition, weekdays: number): number[] => {
    const counts = countSolutions(mode);
    return DAYS_IN_MONTH.flatMap((days, month) => Array.from({ length: days }, (_, index) => index + 1).flatMap(day =>
        Array.from({ length: weekdays }, (_, weekday) => counts.get(month + VALUES_PER_KIND * day + VALUES_PER_KIND ** 2 * weekday) ?? 0)
    ));
};

const toRows = (values: number[], perRow: number): string => {
    const rows: string[] = [];
    for (let start = 0; start < values.length; start += perRow) {
        rows.push(`    ${values.slice(start, start + perRow).join(", ")}`);
    }
    return rows.join(",\n");
};

// The day is the only kind of cell on the easy board, so it is the whole key
const easyCounts = countSolutions(MODES.easy);
const easy = Array.from({ length: MODES.easy.totalPuzzles }, (_, index) => easyCounts.get(index + 1) ?? 0);
const normal = listCounts(MODES.normal, 1);
const hard = listCounts(MODES.hard, WEEKDAYS.length);

writeFileSync(OUTPUT, `/**
 * The number of solutions of every puzzle. Generated by \`scripts/generate-solution-counts.ts\`: do not edit.
 */

/** Every day from 1 to 31. */
export const EASY_SOLUTION_COUNTS: readonly number[] = [
${toRows(easy, 7)}
];

/** Every date from Jan 1 to Dec 31, with Feb 29. */
export const NORMAL_SOLUTION_COUNTS: readonly number[] = [
${toRows(normal, 14)}
];

/** Every date in the same order, each with its seven weekdays from Sunday. One date is half a row. */
export const HARD_SOLUTION_COUNTS: readonly number[] = [
${toRows(hard, 14)}
];
`);
console.log(`Wrote ${easy.length} easy, ${normal.length} normal and ${hard.length} hard counts to ${path.relative(process.cwd(), OUTPUT)}`);
