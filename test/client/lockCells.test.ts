import { lockCells } from "../../src/client/hooks/useBoardPieces";
import { initializePieces } from "../../src/common/initialize";
import type { Piece } from "../../src/common/types";
import { getTransformedShape } from "../../src/common/gameLogic";

const place = (pieces: Piece[], id: number, patch: Partial<Piece>): Piece[] =>
    pieces.map(p => p.id === id ? { ...p, ...patch } : p);

describe("lockCells", () => {
    const pool = initializePieces();

    it("has no lock while no hint piece is on the board", () => {
        expect(lockCells(place(pool, 3, { position: { x: 1, y: 2 } })).size).toBe(0);
    });

    it.each(pool.map(p => p.id))("puts one lock on a filled cell of hint piece %i", (id) => {
        for (const rotation of [0, 90, 180, 270] as const) {
            const pieces = place(pool, id, { position: { x: 1, y: 2 }, rotation, isLocked: true });
            const shape = getTransformedShape(pieces.find(p => p.id === id)!);
            const [[x, y], ...rest] = [...lockCells(pieces)].map(key => key.split(",").map(Number));

            expect(rest).toHaveLength(0);
            expect(shape[y - 2][x - 1]).toBe(true);
        }
    });

    it("puts the lock of each hint piece on its own cell", () => {
        const pieces = place(place(pool, 1, { position: { x: 0, y: 0 }, isLocked: true }), 2, { position: { x: 3, y: 3 }, isLocked: true });
        expect(lockCells(pieces).size).toBe(2);
    });

    it("has no lock in the solution view, also after a reload", () => {
        const solution = pool.map(p => ({ ...p, position: { x: 0, y: 0 }, isLocked: true }));
        expect(lockCells(place(pool, 3, { position: { x: 1, y: 2 }, isLocked: true }), true).size).toBe(0);
        expect(lockCells(solution).size).toBe(0);
    });
});
