import { NORMAL_MODE } from "../../src/common/modes/normal";
import { PIECE_IDS } from "../../src/common/pieceData";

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
