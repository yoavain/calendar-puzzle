import { HARD_MODE } from "../../src/common/modes/hard";
import { NORMAL_MODE } from "../../src/common/modes/normal";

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
});
