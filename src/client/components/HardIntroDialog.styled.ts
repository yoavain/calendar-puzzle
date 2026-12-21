import { keyframes, styled } from "@mui/material/styles";
import { woodSurface } from "../theme/wood";

/** One loop of the animation. The boards and the captions share it, so they stay in step. */
const LOOP = "7s";
const CELL = 24;

const reveal = keyframes`
    0%, 30% { opacity: 0; transform: scale(0.3); }
    40%, 88% { opacity: 1; transform: scale(1); }
    98%, 100% { opacity: 0; transform: scale(0.3); }
`;

const fadeOut = keyframes`
    0%, 30% { opacity: 1; }
    40%, 88% { opacity: 0; }
    98%, 100% { opacity: 1; }
`;

const fadeIn = keyframes`
    0%, 30% { opacity: 0; }
    40%, 88% { opacity: 1; }
    98%, 100% { opacity: 0; }
`;

/**
 * The text and the picture. A phone on its side has little height, so the picture moves next to the text.
 */
export const IntroLayout = styled("div")(({ theme }) => ({
    display: "grid",
    gap: theme.spacing(2.5),
    gridTemplateAreas: "'intro' 'boards' 'points' 'switch'",
    "@media (orientation: landscape) and (max-height: 520px)": {
        gridTemplateColumns: "auto 1fr",
        gridTemplateAreas: "'boards intro' 'boards points' 'boards switch'",
        gridTemplateRows: "auto auto 1fr",
        columnGap: theme.spacing(3),
        rowGap: theme.spacing(1.5),
        alignItems: "start"
    }
}));

export const BoardsRow = styled("div")(({ theme }) => ({
    display: "flex",
    justifyContent: "center",
    gap: theme.spacing(4),
    flexWrap: "wrap"
}));

export const BoardFigure = styled("figure")(({ theme }) => ({
    margin: 0,
    display: "grid",
    justifyItems: "center",
    gap: theme.spacing(1)
}));

export const BoardGrid = styled("div", {
    shouldForwardProp: (prop) => prop !== "columns" && prop !== "rows"
})<{ columns: number; rows: number }>(({ theme, columns, rows }) => ({
    display: "grid",
    gridTemplateColumns: `repeat(${columns}, ${CELL}px)`,
    gridTemplateRows: `repeat(${rows}, ${CELL}px)`,
    padding: theme.spacing(1),
    borderRadius: theme.game.radius.md,
    border: `2px solid ${theme.game.wood.plateEdge}`,
    // The same walnut plate as the board
    ...woodSurface(theme.game.wood.plate),
    backgroundSize: "256px 256px"
}));

export const BoardCellBox = styled("div", {
    shouldForwardProp: (prop) => prop !== "isOpen" && prop !== "isAnimated"
})<{ isOpen: boolean; isAnimated: boolean }>(({ theme, isOpen, isAnimated }) => ({
    display: "grid",
    placeItems: "center",
    boxSizing: "border-box",
    border: "1px solid transparent",
    backgroundClip: "padding-box",
    borderRadius: 2,
    backgroundColor: isOpen ? theme.game.wood.dateTile : theme.game.wood.tile,
    color: isOpen ? theme.game.wood.dateTileText : theme.game.wood.tileText,
    fontSize: 8,
    fontWeight: 700,
    lineHeight: 1,
    ...(isAnimated && {
        animation: `${reveal} ${LOOP} ease-in-out infinite`
    })
}));

/** Two captions on top of each other. One fades out while the other fades in. */
export const CaptionStack = styled("div")({
    display: "grid",
    justifyItems: "center",
    "& > *": { gridArea: "1 / 1" }
});

export const CaptionFading = styled("span", {
    shouldForwardProp: (prop) => prop !== "direction"
})<{ direction: "out" | "in" }>(({ theme, direction }) => ({
    fontWeight: 600,
    fontSize: theme.game.fontSize.sm,
    animation: `${direction === "out" ? fadeOut : fadeIn} ${LOOP} ease-in-out infinite`
}));

export const Caption = styled("figcaption")(({ theme }) => ({
    fontWeight: 600,
    fontSize: theme.game.fontSize.sm
}));

export const SwitchHint = styled("span")(({ theme }) => ({
    display: "inline-flex",
    verticalAlign: "middle",
    margin: theme.spacing(0, 0.5),
    borderRadius: theme.shape.borderRadius,
    border: `1px solid ${theme.palette.divider}`,
    overflow: "hidden",
    fontSize: theme.game.fontSize.sm,
    fontWeight: 600,
    "& > span": { padding: theme.spacing(0, 1.25), lineHeight: 1.8 },
    "& > span[data-chosen='true']": {
        color: theme.palette.primary.main,
        backgroundColor: theme.palette.action.selected
    }
}));
