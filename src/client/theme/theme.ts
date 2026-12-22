import type { ThemeOptions } from "@mui/material/styles";
import { createTheme, keyframes } from "@mui/material/styles";
import { darkTableTokens, lightTableTokens, type GameTableTokens } from "./table";
import { woodSurface, woodTokens, type GameWoodTokens } from "./wood";

// Extend MUI theme interface with custom game tokens
// Note: Piece colors are now in src/common/pieceData.ts
interface GameFontSizeTokens {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
}

// Game-level border-radius tokens (pixels). `board` is a deliberate one-off
// carried over from the original visual design — the playing surface uses a
// larger radius than the rest of the UI to read as a physical object.
interface GameRadiusTokens {
    sm: number;
    md: number;
    lg: number;
    pill: number;
    board: number;
}

// One toolbar button colour: its fill, its fill on hover, and its text.
interface ToolbarColorTokens {
    main: string;
    hover: string;
    text: string;
}

// Game-level color tokens that don't belong to the MUI palette: the
// progress-bar track, medal ranks, on-piece text, the theme-switch pill, and
// the desktop toolbar colours, where each colour means one job.
interface GameColorTokens {
    progress: {
        track: string;
        // Backdrop of the count in the placement bar, so white text stays readable over any piece colour.
        labelBackground: string;
    };
    medal: {
        gold: string;
        silver: string;
        bronze: string;
    };
    onPieceText: string;
    // The notice bar is dark in both themes, so its action colour is the same in both.
    snackbarAction: string;
    switch: {
        track: string;
        thumb: string;
    };
    toolbar: {
        info: ToolbarColorTokens;
        reset: ToolbarColorTokens;
        // Actions fill with palette.primary, whose dark shade is unreadable under
        // the dark theme's black button text, so they only override the hover.
        actionHover: string;
        disabledText: string;
    };
}

declare module "@mui/material/styles" {
    interface Theme {
        game: {
            cellSize: number;
            cellSizePx: string;
            cellGap: number;
            pieceBorderWidth: number;
            hintedOpacity: number;
            solutionRevealedOpacity: number;
            boardBorderColor: string;
            boardBorderLightColor: string;
            hoverColor: string;
            activeColor: string;
            disabledColor: string;
            highlightColor: string;
            highlightTextColor: string;
            invalidDropColor: string;
            invalidDropBorderColor: string;
            backgroundTertiary: string;
            starColor: string;
            extensionColor: string;
            toolbarButtonHeight: number;
            fontSize: GameFontSizeTokens;
            radius: GameRadiusTokens;
            colors: GameColorTokens;
            wood: GameWoodTokens;
            table: GameTableTokens;
        };
    }
    interface ThemeOptions {
        game?: {
            cellSize?: number;
            cellSizePx?: string;
            cellGap?: number;
            pieceBorderWidth?: number;
            hintedOpacity?: number;
            solutionRevealedOpacity?: number;
            boardBorderColor?: string;
            boardBorderLightColor?: string;
            hoverColor?: string;
            activeColor?: string;
            disabledColor?: string;
            highlightColor?: string;
            highlightTextColor?: string;
            invalidDropColor?: string;
            invalidDropBorderColor?: string;
            backgroundTertiary?: string;
            starColor?: string;
            extensionColor?: string;
            toolbarButtonHeight?: number;
            fontSize?: GameFontSizeTokens;
            radius?: GameRadiusTokens;
            colors?: GameColorTokens;
            wood?: GameWoodTokens;
            table?: GameTableTokens;
        };
    }
}

// Game-level font-size tokens (4px step scale around a 16px root)
const gameFontSizeTokens: GameFontSizeTokens = {
    xs: "0.75rem", // 12px
    sm: "0.875rem", // 14px
    md: "1rem", // 16px
    lg: "1.25rem", // 20px
    xl: "1.5rem" // 24px
};

// Game-level border-radius tokens. `board` is intentionally distinct: the
// playing surface and the landing-page 3D slab use the same larger radius.
const gameRadiusTokens: GameRadiusTokens = {
    sm: 4,
    md: 8,
    lg: 16,
    pill: 999,
    board: 22
};

// Shared height (px) for buttons in the desktop top toolbar. Aligns text
// buttons (Solution, Date, Hint, Undo/Redo/Reset) with icon-only buttons so
// they share a single visual baseline.
const toolbarButtonHeight = 32;

// Medal + on-piece colors are theme-invariant: they communicate rank and should
// read the same in both modes. The progress track and the switch pill change
// between modes so they stay legible on each background.
const sharedGameColorTokens = {
    medal: {
        gold: "#FFD700",
        silver: "#C0C0C0",
        bronze: "#CD7F32"
    },
    onPieceText: "#ffffff",
    snackbarAction: "#dcb47c"
};

const lightGameColorTokens: GameColorTokens = {
    ...sharedGameColorTokens,
    progress: {
        track: "#e0e0e0",
        labelBackground: "rgba(0, 0, 0, 0.65)"
    },
    switch: {
        track: "#aab4be",
        thumb: "#ffc107"
    },
    toolbar: {
        info: { main: "#5b6570", hover: "#4a535c", text: "#ffffff" },
        reset: { main: "#b84a00", hover: "#963c00", text: "#ffffff" },
        actionHover: "#3f2616",
        disabledText: "#6f5f45"
    }
};

const darkGameColorTokens: GameColorTokens = {
    ...sharedGameColorTokens,
    progress: {
        track: "#333333",
        labelBackground: "rgba(0, 0, 0, 0.65)"
    },
    switch: {
        track: "#9c8b78",
        thumb: "#5a3825"
    },
    toolbar: {
        info: { main: "#adb5bd", hover: "#ced4da", text: "#111111" },
        reset: { main: "#ffa726", hover: "#ffb74d", text: "#111111" },
        actionHover: "#ebc995",
        disabledText: "#93aca0"
    }
};

// Light theme game tokens
const lightGameTokens = {
    cellSize: 50,
    cellSizePx: "50px",
    cellGap: 0,
    pieceBorderWidth: 2,
    hintedOpacity: 0.7,
    solutionRevealedOpacity: 0.85,
    boardBorderColor: "#999",
    boardBorderLightColor: "#ccc",
    hoverColor: "#f0f0f0",
    activeColor: "#e0e0e0",
    disabledColor: "#ccc",
    highlightColor: "#ffeb3b",
    highlightTextColor: "rgba(0, 0, 0, 0.87)",
    invalidDropColor: "rgba(220, 53, 69, 0.5)",
    invalidDropBorderColor: "#dc3545",
    backgroundTertiary: "#eee",
    starColor: "#ffb74d",
    extensionColor: "#7c3aed",
    toolbarButtonHeight,
    fontSize: gameFontSizeTokens,
    radius: gameRadiusTokens,
    colors: lightGameColorTokens,
    wood: woodTokens,
    table: lightTableTokens
};

// Dark theme game tokens
const darkGameTokens = {
    cellSize: 50,
    cellSizePx: "50px",
    cellGap: 0,
    pieceBorderWidth: 2,
    hintedOpacity: 0.7,
    solutionRevealedOpacity: 0.85,
    boardBorderColor: "#666",
    boardBorderLightColor: "#444",
    hoverColor: "#3d3d3d",
    activeColor: "#4d4d4d",
    disabledColor: "#555",
    highlightColor: "#ffeb3b",
    highlightTextColor: "rgba(0, 0, 0, 0.87)",
    invalidDropColor: "rgba(255, 82, 82, 0.4)",
    invalidDropBorderColor: "#ff5252",
    backgroundTertiary: "#333333",
    starColor: "#ffb74d",
    extensionColor: "#7c3aed",
    toolbarButtonHeight,
    fontSize: gameFontSizeTokens,
    radius: gameRadiusTokens,
    colors: darkGameColorTokens,
    wood: woodTokens,
    table: darkTableTokens
};

// Light theme palette (matching existing CSS variables)
const lightPalette: ThemeOptions = {
    palette: {
        mode: "light",
        primary: {
            main: "#5a3825", // Walnut, the colour of the board
            dark: "#3f2616",
            contrastText: "#ffffff"
        },
        secondary: {
            main: "#6c757d"
        },
        success: {
            main: "#1a7f37",
            dark: "#116329"
        },
        error: {
            main: "#dc3545"
        },
        background: {
            default: "#fff",
            paper: "#f5f5f5"
        },
        text: {
            primary: "#333"
        }
    },
    game: lightGameTokens
};

// Dark theme palette (matching existing CSS variables)
const darkPalette: ThemeOptions = {
    palette: {
        mode: "dark",
        primary: {
            main: "#dcb47c", // Brass, readable on the dark surfaces
            dark: "#b08d58",
            contrastText: "#1c1209"
        },
        secondary: {
            main: "#adb5bd"
        },
        success: {
            main: "#238636",
            dark: "#196c2e"
        },
        error: {
            main: "#f85149"
        },
        background: {
            default: "#1a1a1a",
            paper: "#2d2d2d"
        },
        text: {
            primary: "#ffffff"
        }
    },
    game: darkGameTokens
};

// A dialog rises onto the table from below.
const dialogRise = keyframes`
    from { opacity: 0; transform: translateY(90px) scale(0.92) rotate(-1.2deg); }
`;

// Shared theme options
const sharedOptions: ThemeOptions = {
    typography: {
        fontFamily: [
            "-apple-system",
            "BlinkMacSystemFont",
            "\"Segoe UI\"",
            "Roboto",
            "Oxygen",
            "Ubuntu",
            "Cantarell",
            "\"Open Sans\"",
            "\"Helvetica Neue\"",
            "sans-serif"
        ].join(","),
        h1: { fontSize: "3rem", fontWeight: 600, lineHeight: 1.2 },
        h2: { fontSize: "2.5rem", fontWeight: 600, lineHeight: 1.2 },
        h3: { fontSize: "2rem", fontWeight: 600, lineHeight: 1.25 },
        h4: { fontSize: "1.75rem", fontWeight: 600, lineHeight: 1.3 },
        h5: { fontSize: gameFontSizeTokens.xl, fontWeight: 600, lineHeight: 1.35 },
        h6: { fontSize: gameFontSizeTokens.lg, fontWeight: 600, lineHeight: 1.5 },
        subtitle1: { fontSize: gameFontSizeTokens.md, fontWeight: 500, lineHeight: 1.5 },
        subtitle2: { fontSize: gameFontSizeTokens.sm, fontWeight: 500, lineHeight: 1.5 },
        body1: { fontSize: gameFontSizeTokens.md, fontWeight: 400, lineHeight: 1.5 },
        body2: { fontSize: gameFontSizeTokens.sm, fontWeight: 400, lineHeight: 1.5 },
        caption: { fontSize: gameFontSizeTokens.xs, fontWeight: 400, lineHeight: 1.5 },
        button: { fontSize: gameFontSizeTokens.sm, fontWeight: 500, lineHeight: 1.5 },
        overline: { fontSize: gameFontSizeTokens.xs, fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", lineHeight: 2 }
    },
    shape: {
        borderRadius: gameRadiusTokens.sm
    },
    components: {
        MuiButtonBase: {
            styleOverrides: {
                root: ({ theme }) => ({
                    "&:focus-visible": {
                        outline: `2px solid ${theme.palette.primary.main}`,
                        outlineOffset: 2
                    }
                })
            }
        },
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: "none",
                    fontWeight: 500
                },
                contained: {
                    boxShadow: "none",
                    "&:hover": {
                        boxShadow: "none"
                    }
                }
            },
            defaultProps: {
                disableElevation: true,
                // MuiButtonBase above already draws a :focus-visible outline.
                // MUI's focus ripple stacks a 2.5s infinite scale loop on top of
                // it, which reads as a slow "hum" on the autoFocus'd buttons in
                // YearCompleteDialog and StatsModal for as long as they
                // hold focus. Only the focus ripple is dropped — press ripples
                // still fire.
                disableFocusRipple: true
            }
        },
        MuiIconButton: {
            styleOverrides: {
                root: {
                    borderRadius: gameRadiusTokens.sm
                }
            },
            defaultProps: {
                // Same redundant focus-ripple pulse as MuiButton above. No
                // autoFocus here, but tabbing to an icon button is enough to
                // start it, so leaving this out would hum for keyboard users.
                disableFocusRipple: true
            }
        },
        // A dialog is a card on the table: a walnut frame, a title band and a paper body, over a blurred table.
        // `backgroundImage: none` also stops MUI's elevation overlay, which would lighten the dark paper.
        MuiDialog: {
            styleOverrides: {
                // Only the backdrop of a dialog. The phone drawer keeps the plain one.
                root: {
                    "& .MuiBackdrop-root:not(.MuiBackdrop-invisible)": {
                        background: "radial-gradient(circle at 50% 40%, rgba(40,22,8,0.35), rgba(10,6,3,0.75))",
                        backdropFilter: "blur(7px) saturate(1.2)"
                    }
                },
                paper: ({ theme }) => ({
                    backgroundColor: theme.game.table.dialogPaper,
                    backgroundImage: "none",
                    border: `4px solid ${theme.game.wood.plateEdge}`,
                    boxShadow: `0 40px 80px rgba(0,0,0,0.55), 0 6px 16px rgba(0,0,0,0.35), inset 0 0 0 1px ${theme.game.table.dialogLine}`,
                    borderRadius: theme.game.radius.lg,
                    animation: `${dialogRise} 480ms cubic-bezier(0.2, 0.9, 0.25, 1) backwards`,
                    "@media (prefers-reduced-motion: reduce)": {
                        animation: "none"
                    },
                    // MUI's full-width calculation assumes a 32px margin, so a
                    // smaller margin needs its own width.
                    [theme.breakpoints.down("sm")]: {
                        margin: theme.spacing(2),
                        width: `calc(100% - ${theme.spacing(4)})`,
                        maxWidth: `calc(100% - ${theme.spacing(4)})`,
                        maxHeight: `calc(100% - ${theme.spacing(4)})`
                    },
                    // A phone on its side has little height to give away.
                    "@media (max-height: 500px)": {
                        marginTop: theme.spacing(1),
                        marginBottom: theme.spacing(1),
                        maxHeight: `calc(100% - ${theme.spacing(2)})`
                    },
                    // Touch targets, on any touch device. A mouse keeps the compact size.
                    "@media (pointer: coarse)": {
                        "& .MuiButton-root": {
                            minHeight: 44
                        }
                    }
                })
            }
        },
        MuiDialogTitle: {
            styleOverrides: {
                root: ({ theme }) => ({
                    ...woodSurface(theme.game.wood.plate),
                    color: theme.game.wood.tileText,
                    padding: theme.spacing(2.25, 3),
                    textAlign: "center",
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    textShadow: "0 -1px 0 rgba(0,0,0,0.7), 0 1px 0 rgba(255,226,190,0.25)",
                    boxShadow: "inset 0 1px 0 rgba(255,226,190,0.3), 0 3px 8px rgba(0,0,0,0.4)",
                    // Keeps the shadow of the band over the content that scrolls under it.
                    position: "relative",
                    zIndex: 1,
                    [theme.breakpoints.down("sm")]: {
                        paddingLeft: theme.spacing(2),
                        paddingRight: theme.spacing(2)
                    },
                    // A phone on its side has little height: a slimmer band leaves it to the content
                    "@media (max-height: 500px)": {
                        paddingTop: theme.spacing(1),
                        paddingBottom: theme.spacing(1)
                    }
                })
            }
        },
        MuiDialogContent: {
            styleOverrides: {
                root: ({ theme }) => ({
                    // MUI takes the top padding away under a title. The text would touch the band.
                    ".MuiDialogTitle-root + &": {
                        paddingTop: theme.spacing(2.5),
                        "@media (max-height: 500px)": {
                            paddingTop: theme.spacing(1.5)
                        }
                    },
                    [theme.breakpoints.down("sm")]: {
                        paddingLeft: theme.spacing(2),
                        paddingRight: theme.spacing(2)
                    }
                })
            }
        },
        // Actions end on the same edge as the dialog's text: 24px, or 16px on a phone.
        MuiDialogActions: {
            styleOverrides: {
                root: ({ theme }) => ({
                    padding: theme.spacing(1, 3, 3),
                    // A button that is the only action is the walnut button. Cancel beside another action stays outlined.
                    "& > .MuiButton-outlined:only-child": {
                        backgroundColor: theme.game.wood.plate,
                        borderColor: theme.game.wood.plateEdge,
                        color: theme.game.wood.tileText,
                        boxShadow: "inset 0 1px 0 rgba(255,226,190,0.3), 0 2px 4px rgba(0,0,0,0.35)",
                        "&:hover": {
                            backgroundColor: theme.game.wood.plateEdge
                        }
                    },
                    [theme.breakpoints.down("sm")]: {
                        padding: theme.spacing(1, 2, 2)
                    }
                })
            }
        },
        // MUI Switch renders its hit target via MuiButtonBase. The default
        // ThemeSwitch overrides translate the thumb, which pushes the focus
        // ring off-center; clip the ring to the visible switchBase so it
        // reads as a highlight around the thumb instead of empty space.
        MuiSwitch: {
            styleOverrides: {
                switchBase: ({ theme }) => ({
                    "&.Mui-focusVisible .MuiSwitch-thumb": {
                        boxShadow: `0 0 0 2px ${theme.palette.primary.main}`
                    }
                })
            }
        }
    }
};

export const lightTheme = createTheme({
    ...sharedOptions,
    ...lightPalette
});

export const darkTheme = createTheme({
    ...sharedOptions,
    ...darkPalette
});

export type ThemeMode = "light" | "dark" | "system";
