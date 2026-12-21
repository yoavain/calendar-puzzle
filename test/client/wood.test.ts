import { woodGrain, woodNeighbours, woodPieceCell, woodPieceCellCss, NO_NEIGHBOURS } from "../../src/client/theme/wood";

describe("woodNeighbours", () => {
    it("reads the four sides of a cell", () => {
        const filled = new Set(["0,-1", "-1,0"]);

        expect(woodNeighbours((dx, dy) => filled.has(`${dx},${dy}`))).toEqual({ top: true, right: false, bottom: false, left: true });
    });
});

describe("woodPieceCell", () => {
    it("rounds a corner only when both sides of it are free", () => {
        const style = woodPieceCell("#123456", 3, 0, 0, "50px", { top: false, right: true, bottom: true, left: false });

        expect(style.borderTopLeftRadius).toBe("6px");
        expect(style.borderTopRightRadius).toBe(0);
        expect(style.borderBottomRightRadius).toBe(0);
        expect(style.borderBottomLeftRadius).toBe(0);
    });

    it("rounds all four corners of a lone cell", () => {
        const style = woodPieceCell("#123456", 3, 0, 0, "50px", NO_NEIGHBOURS);

        expect([style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]).toEqual(["6px", "6px", "6px", "6px"]);
    });

    it("keeps the stain colour under the grain", () => {
        const style = woodPieceCell("#123456", 3, 0, 0, "50px");

        expect(style.backgroundColor).toBe("#123456");
        expect(String(style.backgroundImage)).toContain(woodGrain(false));
    });

    it("picks the vertical grain on request", () => {
        expect(String(woodPieceCell("#123456", 3, 0, 0, "50px", NO_NEIGHBOURS, true).backgroundImage)).toContain(woodGrain(true));
    });

    it("moves the grain by one cell for the next cell", () => {
        const first = woodPieceCell("#123456", 3, 0, 0, "50px").backgroundPosition;
        const next = woodPieceCell("#123456", 3, 1, 0, "50px").backgroundPosition;

        expect(next).not.toBe(first);
    });

    it("gives a seam, not a lit edge, on a side that touches the piece", () => {
        const joined = String(woodPieceCell("#123456", 3, 0, 0, "50px", { ...NO_NEIGHBOURS, top: true }).boxShadow);
        const free = String(woodPieceCell("#123456", 3, 0, 0, "50px", NO_NEIGHBOURS).boxShadow);

        expect(joined).toContain("inset 0 1px 0 rgba(0,0,0,0.2)");
        expect(free).toContain("inset 0 1px 0 rgba(255,255,255,0.32)");
    });
});

describe("woodPieceCellCss", () => {
    it("writes the style as css text with dashed names", () => {
        const css = woodPieceCellCss("#123456", 3, 0, 0, "50px", NO_NEIGHBOURS, false);

        expect(css).toContain("background-color:#123456");
        expect(css).toContain("border-top-left-radius:6px");
        expect(css).not.toMatch(/[A-Z]/);
    });
});
