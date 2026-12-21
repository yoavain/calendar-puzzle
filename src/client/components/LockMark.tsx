import type React from "react";
import { styled } from "@mui/material/styles";
import LockIcon from "@mui/icons-material/Lock";

/** A dark token with a brass ring, in the middle of a board cell. It takes no input: the cell under it does. */
const LockBadge = styled("span")(({ theme }) => ({
    position: "absolute",
    inset: "16%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    pointerEvents: "none",
    color: theme.game.wood.accent,
    background: "radial-gradient(circle at 35% 30%, #4a3a2c, #1c140d)",
    boxShadow: `0 0 0 max(1px, calc(${theme.game.cellSizePx} * 0.04)) ${theme.game.wood.accent}, 0 2px 4px rgba(0,0,0,0.55)`,
    "& svg": {
        width: "62%",
        height: "62%"
    }
}));

/** Marks a piece that a hint placed: the player cannot move it. */
export const LockMark: React.FC = () => (
    <LockBadge role="img" aria-label="Locked hint piece">
        <LockIcon />
    </LockBadge>
);
