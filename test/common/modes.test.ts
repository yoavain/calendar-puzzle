import { HARD_MODE } from "../../src/common/modes/hard";
import { NORMAL_MODE } from "../../src/common/modes/normal";
import { getPieceShape, PIECE_IDS } from "../../src/common/pieceData";

describe("NORMAL_MODE", () => {
    it("has 12 month cells and 31 day cells", () => {
        expect(NORMAL_MODE.cells.filter(c => c.kind === "month")).toHaveLength(12);
        expect(NORMAL_MODE.cells.filter(c => c.kind === "day")).toHaveLength(31);
    });

    it("puts every cell on the grid, once", () => {
        const positions = NORMAL_MODE.cells.map(c => `${c.x},${c.y}`);
        expect(new Set(positions).size).toBe(positions.length);
        for (const { x, y } of NORMAL_MODE.cells) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThan(NORMAL_MODE.width);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThan(NORMAL_MODE.height);
        }
    });

    it("lays out January at the top left and the 31st at the end of the last row", () => {
        expect(NORMAL_MODE.cells.find(c => c.kind === "month" && c.value === 0)).toMatchObject({ x: 0, y: 0, label: "Jan" });
        expect(NORMAL_MODE.cells.find(c => c.kind === "month" && c.value === 11)).toMatchObject({ x: 5, y: 1, label: "Dec" });
        expect(NORMAL_MODE.cells.find(c => c.kind === "day" && c.value === 1)).toMatchObject({ x: 0, y: 2 });
        expect(NORMAL_MODE.cells.find(c => c.kind === "day" && c.value === 31)).toMatchObject({ x: 2, y: 6, label: "31" });
    });

    it("uses the 8 pieces", () => {
        expect(NORMAL_MODE.pieceIds).toEqual(PIECE_IDS);
    });
});

describe("HARD_MODE", () => {
    it("has 12 months, 31 days and 7 weekdays on 7 by 8 cells", () => {
        expect(HARD_MODE.width).toBe(7);
        expect(HARD_MODE.height).toBe(8);
        expect(HARD_MODE.cells.filter(c => c.kind === "month")).toHaveLength(12);
        expect(HARD_MODE.cells.filter(c => c.kind === "day")).toHaveLength(31);
        expect(HARD_MODE.cells.filter(c => c.kind === "weekday")).toHaveLength(7);
    });

    it("keeps rows 0 to 5 of the normal board", () => {
        const top = (cells: readonly { x: number; y: number; kind: string; value: number }[]) =>
            cells.filter(c => c.kind !== "weekday" && c.y < 6).map(c => `${c.kind}${c.value}@${c.x},${c.y}`).sort();
        expect(top(HARD_MODE.cells)).toEqual(top(NORMAL_MODE.cells));
    });

    it("puts Sunday to Wednesday after the 31st and Thursday to Saturday on the last row", () => {
        const place = (value: number) => HARD_MODE.cells.find(c => c.kind === "weekday" && c.value === value);
        expect(place(0)).toMatchObject({ x: 3, y: 6, label: "Sun" });
        expect(place(3)).toMatchObject({ x: 6, y: 6, label: "Wed" });
        expect(place(4)).toMatchObject({ x: 4, y: 7, label: "Thu" });
        expect(place(6)).toMatchObject({ x: 6, y: 7, label: "Sat" });
    });

    it("has 10 pieces that fill the 50 cells less the 3 open ones", () => {
        expect(HARD_MODE.pieceIds).toEqual([2, 3, 4, 5, 6, 8, 9, 10, 11, 12]);
        const area = HARD_MODE.pieceIds.reduce((sum, id) => sum + getPieceShape(id).flat().filter(Boolean).length, 0);
        expect(area).toBe(HARD_MODE.cells.length - 3);
    });

    it("allows 9 hints, and the normal mode 7", () => {
        expect(HARD_MODE.maxHints).toBe(9);
        expect(NORMAL_MODE.maxHints).toBe(7);
    });
});
