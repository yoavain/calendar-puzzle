import type { CSSObject } from "@mui/material/styles";
import { feltNoise, woodGrain } from "./wood";

/**
 * What the board stands on, and the objects around it: a pale oak table in window light (light theme)
 * or a green felt table under a lamp (dark theme), the piece tray and the dialog card.
 */
export interface GameTableTokens {
    /** Flat colour of the table. `public/index.html` paints it before the script runs. */
    base: string;
    /** The light and the material of the table, over `base`. */
    surface: CSSObject;
    /** Floor of the piece tray. */
    trayFelt: string;
    /** Wooden rim of the piece tray. */
    trayRim: string;
    dialogPaper: string;
    /** Hairline inside the dialog frame. */
    dialogLine: string;
}

/** The floor and the wooden rim of the piece tray. The rim is the border of the element, so the caller sets its width. */
export const trayBox = (table: GameTableTokens): CSSObject => ({
    backgroundColor: table.trayFelt,
    // Cloth on the floor, wood grain on the rim
    backgroundImage: [
        feltNoise(),
        `linear-gradient(${table.trayFelt}, ${table.trayFelt})`,
        woodGrain(),
        `linear-gradient(${table.trayRim}, ${table.trayRim})`
    ].join(", "),
    backgroundSize: "256px 256px, auto, 256px 256px, auto",
    backgroundOrigin: "border-box",
    backgroundClip: "padding-box, padding-box, border-box, border-box",
    backgroundBlendMode: "soft-light, normal, soft-light, normal",
    borderStyle: "solid",
    borderColor: "transparent",
    boxShadow: "0 14px 30px rgba(0,0,0,0.35), 0 2px 5px rgba(0,0,0,0.3), inset 0 8px 18px rgba(0,0,0,0.4), inset 0 -2px 4px rgba(255,255,255,0.08)"
});

/** The same floor and rim along one edge, painted only. For the carousel, whose size must not change. */
export const trayEdge = (table: GameTableTokens, edge: "top" | "left"): CSSObject => {
    const size = edge === "top" ? "100% 10px" : "10px 100%";
    return {
        backgroundColor: table.trayFelt,
        backgroundImage: [
            woodGrain(edge === "left"),
            `linear-gradient(${table.trayRim}, ${table.trayRim})`,
            feltNoise()
        ].join(", "),
        backgroundSize: `${size}, ${size}, 256px 256px`,
        backgroundPosition: "left top",
        backgroundRepeat: "no-repeat, no-repeat, repeat",
        backgroundBlendMode: "soft-light, normal, soft-light",
        boxShadow: "inset 0 8px 16px rgba(0,0,0,0.35)"
    };
};

/** The shadow of a piece that rests on the felt. */
export const RESTING_PIECE_SHADOW = "drop-shadow(0 2px 1px rgba(0,0,0,0.45)) drop-shadow(5px 11px 9px rgba(0,0,0,0.45))";

export const lightTableTokens: GameTableTokens = {
    base: "#ead9b6",
    surface: {
        backgroundColor: "#ead9b6",
        backgroundImage: [
            // Window light from the top left, darker edges, two shafts of light, plank seams, grain
            "radial-gradient(ellipse 75% 70% at 22% 8%, rgba(255,252,240,0.85), rgba(255,252,240,0) 70%)",
            "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(150,105,45,0.22) 100%)",
            "linear-gradient(115deg, transparent 18%, rgba(255,255,255,0.28) 24%, transparent 31%, transparent 36%, rgba(255,255,255,0.2) 40%, transparent 46%)",
            "repeating-linear-gradient(180deg, rgba(140,100,50,0) 0 178px, rgba(140,100,50,0.22) 178px 180px, rgba(255,255,255,0.35) 180px 181px)",
            woodGrain()
        ].join(", "),
        backgroundSize: "auto, auto, auto, auto, 640px 512px",
        backgroundBlendMode: "normal, multiply, normal, normal, soft-light"
    },
    trayFelt: "#d5c8ae",
    trayRim: "#b98a55",
    dialogPaper: "#fbf5e8",
    dialogLine: "rgba(120,80,30,0.25)"
};

export const darkTableTokens: GameTableTokens = {
    base: "#173b30",
    surface: {
        backgroundColor: "#173b30",
        backgroundImage: [
            // A pool of lamp light behind the board, dark corners, cloth
            "radial-gradient(ellipse 62% 66% at 50% 30%, rgba(255,205,125,0.34), rgba(255,190,100,0.08) 55%, rgba(0,0,0,0) 72%)",
            "radial-gradient(ellipse at 50% 35%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.72) 100%)",
            feltNoise()
        ].join(", "),
        backgroundSize: "auto, auto, 256px 256px",
        backgroundBlendMode: "normal, normal, soft-light"
    },
    trayFelt: "#33302e",
    trayRim: "#7c5530",
    dialogPaper: "#29221d",
    dialogLine: "rgba(255,226,190,0.16)"
};
