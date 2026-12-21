import { styled } from "@mui/material/styles";

/** Space between the cells and the edge of the recess, in px. */
const RECESS_PADDING = 5;
/** Width of the groove round the recess, in px. */
const GROOVE_WIDTH = 3;
const SQUARE_RADIUS = 8;

const FRAME_ROWS = 9;

/**
 * Lies over the whole frame and behind the cells. The frame has the same size for every board, with the
 * board centred in it, so the layer starts where the first cell starts.
 */
export const RecessLayer = styled("div", {
    shouldForwardProp: (prop) => prop !== "rows"
})<{ rows: number }>(({ theme, rows }) => ({
    position: "absolute",
    top: `calc(${theme.game.cellSizePx} * ${(FRAME_ROWS - rows) / 2})`,
    left: theme.game.cellSizePx,
    width: `calc(${theme.game.cellSizePx} * 7)`,
    height: `calc(${theme.game.cellSizePx} * ${rows})`,
    zIndex: -1,
    pointerEvents: "none",
    // A lit lip along the lower edge and a dark wall along the upper edge of the whole pocket, so the grid sits inside a carved cavity
    filter: `drop-shadow(0 1px 0 ${theme.game.wood.plateLight}) drop-shadow(0 -1px 0 rgba(0,0,0,0.45))`
}));

interface SquareProps {
    cellX: number;
    cellY: number;
}

const placed = ({ cellX, cellY }: SquareProps, grow: number, size: string): Record<string, string> => ({
    left: `calc(${size} * ${cellX} - ${grow}px)`,
    top: `calc(${size} * ${cellY} - ${grow}px)`,
    width: `calc(${size} + ${grow * 2}px)`,
    height: `calc(${size} + ${grow * 2}px)`
});

export const RecessGroove = styled("div", {
    shouldForwardProp: (prop) => prop !== "cellX" && prop !== "cellY"
})<SquareProps>(({ theme, ...square }) => ({
    position: "absolute",
    ...placed(square, RECESS_PADDING + GROOVE_WIDTH, theme.game.cellSizePx),
    borderRadius: SQUARE_RADIUS + GROOVE_WIDTH,
    backgroundColor: theme.game.wood.ridge
}));

export const RecessSquare = styled("div", {
    shouldForwardProp: (prop) => prop !== "cellX" && prop !== "cellY"
})<SquareProps>(({ theme, ...square }) => ({
    position: "absolute",
    ...placed(square, RECESS_PADDING, theme.game.cellSizePx),
    borderRadius: SQUARE_RADIUS,
    backgroundColor: theme.game.wood.recess
}));
