import { styled } from "@mui/material/styles";
import { woodSurface } from "../theme/wood";

const PEG_SIZE = 9;
const PEG_HIGHLIGHT = "#fff1d2";

/** A small walnut strip. The board is walnut in both themes, and so is the strip. */
export const PegStrip = styled("span")(({ theme }) => ({
    ...woodSurface(theme.game.wood.plate),
    display: "inline-flex",
    flexShrink: 0,
    alignItems: "center",
    gap: 3,
    padding: "4px 6px",
    border: `1px solid ${theme.game.wood.plateEdge}`,
    borderRadius: 7,
    boxShadow: `inset 0 1px 0 ${theme.game.wood.plateLight}, 0 1px 3px rgba(0,0,0,0.4)`
}));

export const Peg = styled("span", {
    shouldForwardProp: (prop) => prop !== "isFilled"
})<{ isFilled: boolean }>(({ theme, isFilled }) => ({
    width: PEG_SIZE,
    height: PEG_SIZE,
    borderRadius: "50%",
    ...(isFilled
        ? {
            background: `radial-gradient(circle at 35% 30%, ${PEG_HIGHLIGHT}, ${theme.game.wood.accent} 45%, ${theme.game.wood.accentEdge})`,
            boxShadow: "0 1px 1px rgba(0,0,0,0.6)"
        }
        : {
            // An empty hole in the strip
            backgroundColor: theme.game.wood.recess,
            boxShadow: `inset 0 1px 2px #000, 0 1px 0 ${theme.game.wood.plateLight}`
        })
}));
