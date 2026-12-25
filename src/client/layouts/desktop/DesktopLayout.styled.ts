import { styled } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { flipFade } from "../../modes/flip.styled";
import { woodGrain } from "../../theme/wood";
import { trayBox } from "../../theme/table";

// Scaling constants for desktop layout. The toolbar sits outside the scaled
// area, so BASELINE_HEIGHT covers only the title, board and pieces.
export const BASELINE_SIZE = 1200;
export const BASELINE_HEIGHT = 1264;
export const MIN_HEIGHT = 800;

/** The piece pool always has two rows. A mode with more pieces has more columns (8 pieces: 4 x 2, 10 pieces: 5 x 2). */
const POOL_ROWS = 2;
/** One piece wrapper: 5 cells of 50 px. The gap and the padding are the pool grid spacing (16 px each). */
const POOL_WRAPPER_WIDTH = 250;
const POOL_GAP = 16;
const POOL_PADDING = 16;
/** The wooden rim of the tray. It lies inside the padding, so the pool keeps its size. */
const POOL_RIM = 14;
/** The side gutter of the page container. */
const PAGE_GUTTER = 24;

export const getPoolColumns = (pieceCount: number): number => Math.ceil(pieceCount / POOL_ROWS);

const getPoolWidth = (columns: number): number =>
    columns * POOL_WRAPPER_WIDTH + (columns - 1) * POOL_GAP + 2 * POOL_PADDING;

/** The width that the layout is designed for. A wide pool makes it wider than the base size. */
export const getBaselineWidth = (columns: number): number =>
    Math.max(BASELINE_SIZE, getPoolWidth(columns) + 2 * PAGE_GUTTER);

// Responsive layout constants
// These values are tuned for the responsive scaling system to ensure proper spacing and sizing
const PIECES_CONTAINER_GAP_MULTIPLIER = 2; // Increased from 1 for better spacing in responsive layout
const PIECES_CONTAINER_MIN_HEIGHT = 600; // Minimum height for the pieces grid container

/**
 * Main wrapper for the entire app.
 * Handles global drag/drop and viewport overflow.
 */
export const AppWrapper = styled(Box)({
    width: "100%",
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    overflowX: "hidden"
});

/**
 * Holds the top toolbar outside the scaled area, so its controls keep their
 * full size at every window size.
 */
/**
 * Widest toolbar. The row of a signed-in player fits here, with a token balance of three digits. An admin has one more
 * button and gets two rows. The date button has the same width in every mode (`DateLabel`), so a mode switch never
 * changes the number of rows.
 */
const TOOLBAR_MAX_WIDTH = 1280;

export const ToolbarContainer = styled(Container)(({ theme }) => ({
    maxWidth: TOOLBAR_MAX_WIDTH,
    flexShrink: 0,
    paddingTop: theme.spacing(2),
    paddingBottom: theme.spacing(2)
}));

/**
 * The toolbar's three groups: information, date and hint, then moves. A narrow
 * window wraps whole groups to a second row.
 */
export const ToolbarGroups = styled("div")(({ theme }) => ({
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    alignItems: "center",
    columnGap: theme.spacing(2.5),
    rowGap: theme.spacing(1),
    minWidth: 0,
    // The date label changes with the mode, so the buttons fade while the board turns.
    ...flipFade
}));

export const ToolbarGroup = styled("div")(({ theme }) => ({
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(1)
}));

/** Joins Undo and Redo into one pair, split by a 1px line of the page colour. */
export const UndoRedoPair = styled("div")({
    display: "flex",
    gap: 1,
    "& > span:first-of-type button": {
        borderTopRightRadius: 0,
        borderBottomRightRadius: 0
    },
    "& > span:last-of-type button": {
        borderTopLeftRadius: 0,
        borderBottomLeftRadius: 0
    },
    // Keeps the focus ring above the button it touches.
    "& > span:focus-visible, & button:focus-visible": {
        position: "relative",
        zIndex: 1
    }
});

// Toolbar colours each mean one job, and a disabled button has no fill or
// border, so it can never be mistaken for an enabled one.
export const toolbarButtonSx = (theme: Theme) => ({
    minHeight: theme.game.toolbarButtonHeight,
    "&.Mui-disabled": {
        backgroundColor: "transparent",
        borderColor: "transparent",
        color: theme.game.colors.toolbar.disabledText
    }
});

export const toolbarActionSx = (theme: Theme) => ({
    ...toolbarButtonSx(theme),
    "&:hover": {
        backgroundColor: theme.game.colors.toolbar.actionHover
    }
});

export const toolbarInfoSx = (theme: Theme) => ({
    ...toolbarButtonSx(theme),
    backgroundColor: theme.game.colors.toolbar.info.main,
    color: theme.game.colors.toolbar.info.text,
    "&:hover": {
        backgroundColor: theme.game.colors.toolbar.info.hover
    }
});

export const toolbarResetSx = (theme: Theme) => ({
    ...toolbarButtonSx(theme),
    backgroundColor: theme.game.colors.toolbar.reset.main,
    color: theme.game.colors.toolbar.reset.text,
    "&:hover": {
        backgroundColor: theme.game.colors.toolbar.reset.hover
    }
});

/**
 * Container that applies responsive scaling to its contents.
 * Uses CSS transform to scale the game to fit the viewport.
 */
export const ScaleContainer = styled(Box, {
    shouldForwardProp: (prop) => prop !== "baselineWidth"
})<{ scale: number; baselineWidth?: number }>(({ scale, baselineWidth = BASELINE_SIZE }) => {
    // Calculate negative margin to compensate for scaled-down content
    // Clamp scale to prevent excessive negative margins on very small screens
    const clampedScale = Math.max(scale, 0.3);
    
    // Use a precise scale to avoid sub-pixel misalignment
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const preciseScale = Math.round(clampedScale * dpr * 1000) / (dpr * 1000);
    const marginValue = preciseScale < 1 ? `calc(${BASELINE_HEIGHT}px * (${preciseScale} - 1))` : 0;
    
    return {
        width: baselineWidth,
        height: "auto",
        minHeight: BASELINE_HEIGHT,
        transform: `scale(${preciseScale})`,
        transformOrigin: "top center",
        flexShrink: 0,
        marginBottom: marginValue,
        overflow: "visible"
    };
});

/** Height of the wordmark in the game title, in px. */
const WORDMARK_HEIGHT = 48;

/**
 * One word of the pixel wordmark, cut from stained wood. The image is the mask and the colour; the grain and a
 * light from the top lie over it. The shadows give the letters thickness, so they sit on the outer element:
 * a mask on the same element would cut them off. `ratio` is the width of the image over its height.
 */
/** The thickness under the letters. On the dark table it is lighter wood with a lit top, so the brown letters show. */
const WORDMARK_EDGE = {
    light: "drop-shadow(0 1px 0 #3a2314) drop-shadow(0 1px 0 #3a2314) drop-shadow(0 1px 0 #2a180d) drop-shadow(0 6px 6px rgba(0,0,0,0.35))",
    dark: [
        "drop-shadow(0 -1px 0 rgba(255,226,190,0.45))",
        "drop-shadow(0 1px 0 #8a6440)",
        "drop-shadow(0 1px 0 #6b4a2e)",
        "drop-shadow(0 6px 6px rgba(0,0,0,0.55))"
    ].join(" ")
};

export const WordmarkWord = styled("span", {
    shouldForwardProp: (prop) => prop !== "src" && prop !== "ratio"
})<{ src: string; ratio: number }>(({ theme, src, ratio }) => ({
    display: "block",
    width: Math.round(WORDMARK_HEIGHT * ratio),
    height: WORDMARK_HEIGHT,
    filter: WORDMARK_EDGE[theme.palette.mode],
    "&::before": {
        content: "\"\"",
        display: "block",
        width: "100%",
        height: "100%",
        backgroundImage: `${woodGrain()}, linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0) 45%, rgba(0,0,0,0.45)), url("${src}")`,
        backgroundSize: "256px 256px, 100% 100%, 100% 100%",
        backgroundBlendMode: "soft-light, soft-light, normal",
        maskImage: `url("${src}")`,
        maskSize: "100% 100%",
        WebkitMaskImage: `url("${src}")`,
        WebkitMaskSize: "100% 100%"
    }
}));

/**
 * Game title: the CALENDAR / PUZZLE pixel wordmark from the landing page,
 * set on one line. Each word carries its accessible name.
 */
export const GameTitle = styled(Typography)(({ theme }) => ({
    marginBottom: theme.spacing(2),
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-end",
    gap: theme.spacing(1.5),
    userSelect: "none",
    WebkitUserSelect: "none",
    MozUserSelect: "none",
    msUserSelect: "none"
})) as typeof Typography;

/**
 * Container for the pieces grid (two rows on desktop).
 * Holds all unplaced pieces.
 */
export const PiecesContainer = styled(Box, {
    shouldForwardProp: (prop) => prop !== "columns"
})<{ columns?: number }>(({ theme, columns = 4 }) => ({
    display: "grid",
    gridTemplateColumns: `repeat(${columns}, 1fr)`,
    gap: theme.spacing(PIECES_CONTAINER_GAP_MULTIPLIER),
    marginTop: theme.spacing(2),
    padding: POOL_PADDING - POOL_RIM,
    ...trayBox(theme.game.table),
    borderWidth: POOL_RIM,
    borderRadius: theme.game.radius.board,
    justifyItems: "center",
    maxWidth: getPoolWidth(columns),
    marginLeft: "auto",
    marginRight: "auto",
    ...flipFade,
    height: "auto",
    minHeight: PIECES_CONTAINER_MIN_HEIGHT,
    overflowY: "visible",
    marginBottom: theme.spacing(2),
    cursor: "default",
    userSelect: "none",
    WebkitUserSelect: "none",
    MozUserSelect: "none",
    msUserSelect: "none",
    "& > *": {
        marginBottom: 0,
        width: "100%"
    }
}));

/**
 * Wrapper for individual pieces in the pool.
 * Contains both the piece and its controls.
 */
export const PiecePoolWrapper = styled(Box)(({ theme }) => ({
    position: "relative",
    padding: theme.spacing(1),
    width: `calc(${theme.game.cellSizePx} * 5)`,
    height: `calc(${theme.game.cellSizePx} * 6)`,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start"
}));
