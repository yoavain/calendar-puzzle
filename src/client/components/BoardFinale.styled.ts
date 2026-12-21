import { keyframes, styled } from "@mui/material/styles";

/** Length of the dimming of the room, in ms. It outlasts the rest and then clears by itself. */
const DIM_MS = 3000;
/** The golden light starts when the win sweep is under way. */
const SHEEN_DELAY_MS = 620;
const SHEEN_MS = 900;
/** The date lights up as the light leaves the board. */
const FLARE_DELAY_MS = 1350;
const FLARE_MS = 1500;

/** Over the page and under the dialogs (MUI modal z-index 1300) and the confetti. */
const DIM_Z_INDEX = 1200;
/** Over the cells of the board. */
const BOARD_EFFECT_Z_INDEX = 6;

const dim = keyframes`
    0% { opacity: 0; }
    15%, 75% { opacity: 1; }
    100% { opacity: 0; }
`;

const glide = keyframes`
    0% { left: -70%; opacity: 1; }
    100% { left: 140%; opacity: 1; }
`;

const halo = keyframes`
    0% { opacity: 0; transform: scale(0.7); }
    30% { opacity: 1; transform: scale(1.25); }
    70% { opacity: 0.75; transform: scale(1); }
    100% { opacity: 0; transform: scale(1); }
`;

// Ends on the resting tile and then leaves, so the real tile under it takes over
const dateJump = keyframes`
    0% { opacity: 1; transform: none; }
    30% { opacity: 1; transform: translateY(-6px) scale(1.22); filter: brightness(1.2); }
    60%, 99% { opacity: 1; transform: none; }
    100% { opacity: 0; }
`;

/** Darkens the room round the board. Its centre is set from the place of the board. */
export const RoomDim = styled("div")({
    position: "fixed",
    inset: 0,
    zIndex: DIM_Z_INDEX,
    pointerEvents: "none",
    opacity: 0,
    animation: `${dim} ${DIM_MS}ms ease forwards`
});

/** A band of golden light that crosses the board once. */
export const Sheen = styled("div")(({ theme }) => ({
    position: "absolute",
    inset: 0,
    zIndex: BOARD_EFFECT_Z_INDEX,
    overflow: "hidden",
    borderRadius: theme.game.radius.board - 4,
    pointerEvents: "none",
    "&::after": {
        content: "\"\"",
        position: "absolute",
        top: "-60%",
        bottom: "-60%",
        left: "-70%",
        width: "46%",
        transform: "rotate(24deg)",
        opacity: 0,
        background: "linear-gradient(90deg, transparent, rgba(255,214,130,0) 20%, rgba(255,236,190,0.75) 50%, rgba(255,214,130,0) 80%, transparent)",
        animation: `${glide} ${SHEEN_MS}ms cubic-bezier(0.4, 0, 0.3, 1) ${SHEEN_DELAY_MS}ms`
    }
}));

/** Lies on a date cell and holds its glow and its jumping copy. */
export const DateFlare = styled("div")(({ theme }) => ({
    position: "absolute",
    width: theme.game.cellSizePx,
    height: theme.game.cellSizePx,
    zIndex: BOARD_EFFECT_Z_INDEX,
    pointerEvents: "none",
    "&::before": {
        content: "\"\"",
        position: "absolute",
        inset: 0,
        borderRadius: 8,
        opacity: 0,
        boxShadow: "0 0 0 2px #ffe9a8, 0 0 24px 10px rgba(255,200,60,0.85), 0 0 70px 30px rgba(255,170,20,0.45)",
        animation: `${halo} ${FLARE_MS}ms ease-out ${FLARE_DELAY_MS}ms`
    }
}));

export const DateTile = styled("span")(({ theme }) => ({
    position: "absolute",
    inset: 2,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    opacity: 0,
    fontWeight: "bold",
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    backgroundColor: theme.game.wood.dateTile,
    backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 45%, rgba(120,70,0,0.25) 100%)",
    color: theme.game.wood.dateTileText,
    animation: `${dateJump} 900ms cubic-bezier(0.3, 1.6, 0.5, 1) ${FLARE_DELAY_MS}ms`
}));
