import type React from "react";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import type { SxProps, Theme } from "@mui/material/styles";
import type { Puzzle } from "../../common/puzzle";
import { CLIENT_MODES, MODE_LIST } from "./clientModes";
import { useMode } from "./ModeContext";

/** Height of the switch row on a phone. The board area gives this height up. */
export const MODE_SWITCH_ROW_HEIGHT = 36;

/**
 * Chooses between the normal and the hard puzzle. The layout restarts with the mode that is chosen.
 * The new mode opens the same month and day. A hard puzzle takes the weekday of the latest time that the date occurred.
 * Each mode keeps its own saved board, and it comes back when the board is for the puzzle that opens.
 */
export const ModeSwitch: React.FC<{ currentDate: Puzzle; sx?: SxProps<Theme> }> = ({ currentDate, sx }) => {
    const { mode, setMode } = useMode();

    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={mode}
            // A tap on the chosen mode gives null: it stays chosen
            onChange={(_, next: typeof mode | null) => {
                if (next !== null) {
                    setMode(next, CLIENT_MODES[next].puzzleOnDate(currentDate, new Date()));
                }
            }}
            role="radiogroup"
            aria-label="Game mode"
            data-testid="mode-switch"
            sx={sx}
        >
            {MODE_LIST.map(({ id, label }) => (
                // One choice of two: a radio, not a toggle. A toggle has aria-pressed, which the piece buttons use.
                <ToggleButton key={id} value={id} role="radio" aria-checked={id === mode} aria-pressed={undefined} sx={{ px: 2, py: 0.25, textTransform: "none", fontWeight: 600 }}>
                    {label}
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
};

/** The switch in its own row, centered. For the phone layouts. */
export const ModeSwitchRow: React.FC<{ currentDate: Puzzle }> = ({ currentDate }) => (
    <ModeSwitch currentDate={currentDate} sx={{ alignSelf: "center", height: MODE_SWITCH_ROW_HEIGHT - 6, my: "3px", flexShrink: 0 }} />
);
