import type React from "react";
import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import type { SxProps, Theme } from "@mui/material/styles";
import type { Puzzle } from "../../common/puzzle";
import { useUser } from "../context/UserContext";
import { DifficultyMarker } from "../components/DifficultyMarker";
import { MODE_LIST } from "./clientModes";
import { useMode } from "./ModeContext";
import { puzzleForSwitch } from "./switchPuzzle";

/** Height of the switch row on a phone. The board area gives this height up. */
export const MODE_SWITCH_ROW_HEIGHT = 36;

/**
 * Chooses the mode of the puzzle. The layout restarts with the mode that is chosen.
 * The new mode opens the same month and day, see `puzzleForSwitch`.
 * Each mode keeps its own saved board, and it comes back when the board is for the puzzle that opens.
 */
export const ModeSwitch: React.FC<{ currentDate: Puzzle; sx?: SxProps<Theme> }> = ({ currentDate, sx }) => {
    const { mode, setMode } = useMode();
    const { user } = useUser();

    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={mode}
            // A tap on the chosen mode gives null: it stays chosen
            onChange={(_, next: typeof mode | null) => {
                if (next !== null) {
                    setMode(next, puzzleForSwitch(next, currentDate, new Date(), user !== null));
                }
            }}
            role="radiogroup"
            aria-label="Game mode"
            data-testid="mode-switch"
            sx={sx}
        >
            {MODE_LIST.map(({ id, label }) => (
                // One choice of the list: a radio, not a toggle. A toggle has aria-pressed, which the piece buttons use.
                <ToggleButton key={id} value={id} role="radio" aria-checked={id === mode} aria-pressed={undefined} sx={{ px: 2, py: 0.25, textTransform: "none", fontWeight: 600 }}>
                    {label}
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
};

/** The switch in its own row, centered, with the difficulty of the puzzle at the right end. For the phone layouts. */
export const ModeSwitchRow: React.FC<{ currentDate: Puzzle }> = ({ currentDate }) => (
    // The outer columns are equal, so the switch stays in the middle. On the narrowest phones it moves left to give the marker its place
    <Box sx={{ alignSelf: "stretch", flexShrink: 0, height: MODE_SWITCH_ROW_HEIGHT, display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", columnGap: 1, px: 1.5 }}>
        <ModeSwitch currentDate={currentDate} sx={{ gridColumn: 2, height: MODE_SWITCH_ROW_HEIGHT - 6 }} />
        <Box sx={{ justifySelf: "end", display: "flex" }}>
            <DifficultyMarker puzzle={currentDate} />
        </Box>
    </Box>
);
