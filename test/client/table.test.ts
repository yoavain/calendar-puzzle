import { darkTableTokens, lightTableTokens, trayBox, trayEdge } from "../../src/client/theme/table";

describe.each([["light", lightTableTokens], ["dark", darkTableTokens]])("the %s tray", (_name, table) => {
    it("has a felt floor and a wooden rim on the border, with the width left to the caller", () => {
        const box = trayBox(table);

        expect(box.backgroundColor).toBe(table.trayFelt);
        expect(box.backgroundImage).toContain(table.trayRim);
        expect(box.backgroundClip).toBe("padding-box, padding-box, border-box, border-box");
        expect(box).not.toHaveProperty("borderWidth");
    });

    it.each([["top", "100% 10px"], ["left", "10px 100%"]] as const)("paints a rim along the %s edge and changes no size", (edge, strip) => {
        const style = trayEdge(table, edge);

        expect(style.backgroundSize).toBe(`${strip}, ${strip}, 256px 256px`);
        // The carousel shrinks the board when it grows, so the rim is paint only
        expect(Object.keys(style).filter(key => /width|height|padding|margin|^border/i.test(key))).toEqual([]);
    });
});
