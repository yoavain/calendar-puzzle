import { alpha, styled } from "@mui/material/styles";
import { keyframes } from "@emotion/react";
import { getPieceColor } from "../utils/pieceColors";
import { woodPieceCell, woodSurface, type WoodNeighbours } from "../theme/wood";
import { duringFlip, FLIP_IN_MS, FLIP_OUT_MS } from "../modes/flip";

// Animations
export const revealCellAnim = keyframes`
    from { opacity: 0; }
    to   { opacity: 1; }
`;

export const invalidDropShake = keyframes`
    0%, 100% {
        transform: translateX(0);
    }
    10%, 30%, 50%, 70%, 90% {
        transform: translateX(-4px);
    }
    20%, 40%, 60%, 80% {
        transform: translateX(4px);
    }
`;

// A placed piece drops the last few pixels onto the board and flashes. Every
// cell of the piece runs it with the same timing, so the piece moves as one.
// It reaches the cell's resting opacity (--cell-opacity, below 1 in the
// solution view) as it touches down.
export const pieceLandAnim = keyframes`
    0% {
        opacity: 0;
        transform: translateY(-12px);
        animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
    }
    35% {
        opacity: var(--cell-opacity, 1);
        transform: translateY(0);
        filter: brightness(1.6);
        animation-timing-function: ease-out;
    }
    100% {
        transform: translateY(0);
        filter: brightness(1);
    }
`;

// Win sweep: each cell lifts and brightens, staggered by --win-delay so a
// diagonal wave crosses the board from the top-left corner.
export const winSweepAnim = keyframes`
    35% {
        transform: translateY(-4px);
        filter: brightness(1.45);
    }
`;

/** Per-cell delay for the win sweep, along the top-left -> bottom-right diagonal. */
export const winSweepDelay = (x: number, y: number): string => `${Math.round((x * 0.6 + y * 0.8) * 55)}ms`;

/** Length of the fade that shows a cell, in ms. */
export const REVEAL_MS = 300;

const REVEAL_ANIMATION = `${revealCellAnim} ${REVEAL_MS}ms ease-out var(--reveal-delay, 0ms) backwards`;

// Browsers match running animations by name, so adding or dropping the
// landing / sweep entries never restarts the reveal fade that precedes them.
const cellAnimation = (isLanding?: boolean, isCelebrating?: boolean): string => [
    REVEAL_ANIMATION,
    ...(isLanding ? [`${pieceLandAnim} 480ms 0ms`] : []),
    ...(isCelebrating ? [`${winSweepAnim} 560ms ease-out var(--win-delay, 0ms)`] : [])
].join(", ");

/**
 * The frame has the same size for every board: 7 cells across and 9 cells down, margins included.
 * A board with more rows takes the extra rows out of the top and bottom margins. A board with fewer rows adds to them.
 */
export const FRAME_ROWS = 9;

// The board lifts toward the viewer while it turns, so it has depth: the perspective makes it larger as it comes forward,
// and its shadow falls farther. Edge-on is the closest point. The old board goes up to there, and the new board comes down from there.
const flipTransform = (z: number, x: number, y: number): string => `perspective(1400px) translateZ(${z}px) rotateX(${x}deg) rotateY(${y}deg)`;
const FLIP_LIFT_PX = 160;
const FLIP_TILT_DEG = -7;
const FLIP_SHADOW_RESTING = "drop-shadow(0 0 0 rgba(0,0,0,0))";
const FLIP_SHADOW_LIFTED = "drop-shadow(0 50px 36px rgba(0,0,0,0.45))";

const boardFlipOut = keyframes`
    from {
        transform: ${flipTransform(0, 0, 0)};
        filter: ${FLIP_SHADOW_RESTING};
    }
    to {
        transform: ${flipTransform(FLIP_LIFT_PX, FLIP_TILT_DEG, 90)};
        filter: ${FLIP_SHADOW_LIFTED};
    }
`;

const boardFlipIn = keyframes`
    from {
        transform: ${flipTransform(FLIP_LIFT_PX, FLIP_TILT_DEG, -90)};
        filter: ${FLIP_SHADOW_LIFTED};
    }
    to {
        transform: ${flipTransform(0, 0, 0)};
        filter: ${FLIP_SHADOW_RESTING};
    }
`;

// Board container
export const BoardContainer = styled("div", {
    shouldForwardProp: (prop) => prop !== "rows" && prop !== "hasBrassInlay"
})<{ rows?: number; hasBrassInlay?: boolean }>(({ theme, rows = 7, hasBrassInlay = false }) => ({
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 0,
    // A walnut plate. The board is a physical object, so both themes draw it the same
    ...woodSurface(theme.game.wood.plate),
    backgroundSize: "256px 256px",
    // A stacking context for the recess layer behind the cells. Not `isolation`: it would flatten the 3D scene of the landing page
    zIndex: 0,
    padding: `calc(${theme.game.cellSizePx} * ${(FRAME_ROWS - rows) / 2}) ${theme.game.cellSizePx}`,
    border: `4px solid ${theme.game.wood.plateEdge}`,
    borderRadius: theme.game.radius.board,
    boxShadow: [
        "0 14px 32px rgba(0,0,0,0.5)",
        "0 2px 5px rgba(0,0,0,0.45)",
        // The inlay is paint only, so the board keeps its size
        ...(hasBrassInlay
            ? [`inset 0 0 0 2px ${theme.game.wood.accentEdge}`, `inset 0 0 0 5px ${theme.game.wood.accent}`, `inset 0 0 0 6px ${theme.game.wood.accentEdge}`]
            : [`inset 0 0 0 1px ${theme.game.wood.plateLight}`]),
        "inset 0 3px 10px rgba(255,226,190,0.14)",
        "inset 0 -5px 12px rgba(0,0,0,0.35)"
    ].join(", "),
    boxSizing: "content-box",
    width: `calc(${theme.game.cellSizePx} * 7)`,
    minWidth: `calc(${theme.game.cellSizePx} * 7)`,
    maxWidth: `calc(${theme.game.cellSizePx} * 7)`,
    marginLeft: "auto",
    marginRight: "auto",
    // The turn between the modes. The board takes no input while it turns.
    [duringFlip("out")]: { animation: `${boardFlipOut} ${FLIP_OUT_MS}ms cubic-bezier(0.55, 0, 0.85, 0.5) forwards` },
    [duringFlip("in")]: { animation: `${boardFlipIn} ${FLIP_IN_MS}ms cubic-bezier(0.15, 0.5, 0.35, 1) both` },
    [duringFlip("any")]: { pointerEvents: "none" },
    userSelect: "none",
    WebkitUserSelect: "none",
    MozUserSelect: "none",
    msUserSelect: "none"
}));

// Board row
export const BoardRow = styled("div")({
    display: "flex",
    gap: 0
});

// Board cell props
export interface BoardCellProps {
    isPlayable?: boolean;
    isHighlighted?: boolean;
    isPieceCell?: boolean;
    isHidden?: boolean;
    isStyled?: boolean;
    isLocked?: boolean;
    isInvalidDrop?: boolean;
    isDragOver?: boolean;
    pieceId?: number;
    solutionRevealed?: boolean;
    isSolved?: boolean;
    /** Renders a keyboard-focus outline when the keyboard cursor is on this cell. */
    isKeyboardCursor?: boolean;
    /** Plays the landing animation (cell of the piece that was just placed). */
    isLanding?: boolean;
    /** Plays the win sweep (the board was just solved). */
    isCelebrating?: boolean;
    /** Place of the cell on the board. The grain of a piece runs on across its cells. */
    cellX?: number;
    cellY?: number;
    /** Sides of a piece cell that touch another cell of the same piece. */
    neighbours?: WoodNeighbours;
    /** The grain of the piece runs top to bottom. */
    verticalGrain?: boolean;
}

// Board cell
export const BoardCell = styled("div", {
    shouldForwardProp: (prop) => ![
        "isPlayable",
        "isHighlighted",
        "isPieceCell",
        "isHidden",
        "isStyled",
        "isLocked",
        "isInvalidDrop",
        "isDragOver",
        "pieceId",
        "solutionRevealed",
        "isSolved",
        "isKeyboardCursor",
        "isLanding",
        "isCelebrating",
        "cellX",
        "cellY",
        "neighbours",
        "verticalGrain"
    ].includes(prop as string)
})<BoardCellProps>(({
    theme,
    isPlayable,
    isHighlighted,
    isPieceCell,
    isHidden,
    isStyled,
    isLocked,
    isInvalidDrop,
    isDragOver,
    pieceId,
    solutionRevealed,
    isSolved,
    isKeyboardCursor,
    isLanding,
    isCelebrating,
    cellX = 0,
    cellY = 0,
    neighbours,
    verticalGrain
}) => ({
    width: theme.game.cellSizePx,
    height: theme.game.cellSizePx,
    // A tile sits in the recess with a thin gap round it. The gap is part of the cell, so the cell keeps its size
    border: "2px solid transparent",
    backgroundClip: "padding-box",
    borderRadius: 6,
    display: isStyled ? "flex" : "block",
    alignItems: isStyled ? "center" : undefined,
    justifyContent: isStyled ? "center" : undefined,
    textAlign: isStyled ? "center" : undefined,
    backgroundColor: theme.game.wood.tile,
    backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.22) 100%)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), 0 1px 1px rgba(0,0,0,0.5)",
    color: theme.game.wood.tileText,
    cursor: isSolved ? "default" : "pointer",
    margin: 0,
    padding: 0,
    boxSizing: "border-box",
    animation: cellAnimation(isLanding, isCelebrating),
    "@media (prefers-reduced-motion: reduce)": {
        animation: REVEAL_ANIMATION
    },
    transition: "background-color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, opacity 0.15s ease, transform 0.15s ease",

    // Hidden cell
    ...(isHidden && {
        visibility: "hidden",
        pointerEvents: "none"
    }),

    // Non-playable cell
    ...(!isPlayable && !isPieceCell && {
        backgroundColor: theme.game.hoverColor,
        cursor: isSolved ? "default" : "not-allowed",
        color: theme.game.disabledColor
    }),

    // Highlighted cell (current day and month)
    ...(isHighlighted && {
        backgroundColor: theme.game.wood.dateTile,
        color: theme.game.wood.dateTileText,
        fontWeight: "bold",
        backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 45%, rgba(120,70,0,0.25) 100%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45), 0 1px 1px rgba(0,0,0,0.5)"
    }),

    // Drag over feedback - enhanced visual cue for valid drop zones
    ...(isDragOver && {
        backgroundColor: alpha(theme.game.wood.accent, 0.15),
        boxShadow: `inset 0 0 12px ${alpha(theme.game.wood.accent, 0.25)}, 0 0 8px ${alpha(theme.game.wood.accent, 0.19)}`,
        outline: `2px solid ${theme.game.wood.accent}`,
        outlineOffset: -2,
        transform: "scale(1.02)",
        zIndex: 5,
        position: "relative" as const
    }),

    // Playable cell hover / keyboard focus (only when not a piece cell)
    ...(!isPieceCell && isPlayable && !isSolved && {
        "&:hover": {
            backgroundColor: alpha(theme.game.wood.accent, 0.12),
            boxShadow: `0 0 0 2px ${theme.game.wood.accent}`,
            zIndex: 2,
            position: "relative" as const
        },
        "&:focus-visible": {
            backgroundColor: alpha(theme.game.wood.accent, 0.12),
            outline: `2px solid ${theme.game.wood.accent}`,
            outlineOffset: -2,
            zIndex: 2,
            position: "relative" as const
        }
    }),

    // Piece cell styling
    ...(isPieceCell && {
        ...woodPieceCell(getPieceColor(pieceId ?? 1), pieceId ?? 1, cellX, cellY, theme.game.cellSizePx, neighbours, verticalGrain),
        color: theme.game.colors.onPieceText,
        border: 0,
        borderRadius: undefined,
        backgroundClip: "border-box",
        outline: "none",
        cursor: isSolved ? "default" : (isLocked ? "not-allowed" : "move"),
        margin: 0,
        padding: 0,
        boxSizing: "border-box",
        display: "block",
        // A hint piece has its full colour and shows a lock (`LockMark`). Only the solution view is faded.
        opacity: "var(--cell-opacity)",
        "--cell-opacity": solutionRevealed ? (isLocked ? theme.game.hintedOpacity : theme.game.solutionRevealedOpacity) : 1,
        // Holds the lock
        ...(isLocked && { position: "relative" as const }),

        ...(!isSolved && {
            "&:hover": {
                filter: isLocked ? "none" : "brightness(1.08)"
            },
            "&:focus-visible": {
                outline: `2px solid ${theme.game.wood.accent}`,
                outlineOffset: -2,
                zIndex: 2,
                position: "relative" as const
            }
        })
    }),

    // Invalid drop feedback
    ...(isInvalidDrop && {
        backgroundColor: `${theme.game.invalidDropColor} !important`,
        boxShadow: `inset 0 0 0 2px ${theme.game.invalidDropBorderColor} !important`,
        animation: `${invalidDropShake} 0.5s ease-in-out`,
        animationDelay: "0s",
        zIndex: 10,
        position: "relative" as const
    }),

    // Keyboard cursor outline (keyboard-drag anchor)
    ...(isKeyboardCursor && !isHidden && {
        outline: `2px solid ${theme.game.wood.accent}`,
        outlineOffset: -2,
        zIndex: 4,
        position: "relative" as const
    })
}));

// Styled cell text
export const StyledCellText = styled("span")({
    fontSize: "1em",
    fontWeight: "bold",
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "color 0.2s ease"
});
