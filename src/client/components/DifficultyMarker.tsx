import type React from "react";
import { useId, useState } from "react";
import Typography from "@mui/material/Typography";
import { difficultyOf, difficultyRanges } from "../../common/difficulty/index";
import type { Puzzle } from "../../common/puzzle";
import { DIFFICULTY_COPY } from "../copy/difficultyCopy";
import { CLIENT_MODES } from "../modes/clientModes";
import { LegendList, LegendPopover, LegendRow, MarkerButton } from "./DifficultyMarker.styled";
import { DifficultyPegs } from "./DifficultyPegs";

/**
 * The difficulty level of the puzzle on the board. A press opens the legend of its mode.
 * The legend shows the range of each level, and never the exact number of solutions of the puzzle.
 */
export const DifficultyMarker: React.FC<{ puzzle: Puzzle }> = ({ puzzle }) => {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const titleId = useId();
    const level = difficultyOf(puzzle);

    return (
        <>
            <MarkerButton
                onClick={event => setAnchor(event.currentTarget)}
                aria-haspopup="dialog"
                aria-expanded={anchor !== null}
                data-testid="difficulty-marker"
            >
                <DifficultyPegs level={level} />
            </MarkerButton>
            <LegendPopover
                open={anchor !== null}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                transformOrigin={{ vertical: "top", horizontal: "center" }}
                slotProps={{ paper: { role: "dialog", "aria-labelledby": titleId } }}
            >
                <Typography id={titleId} variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
                    {DIFFICULTY_COPY.legendTitle(CLIENT_MODES[puzzle.mode].label)}
                </Typography>
                <LegendList>
                    {difficultyRanges(puzzle.mode).map(range => (
                        <LegendRow key={range.level} aria-current={range.level === level || undefined}>
                            <DifficultyPegs level={range.level} />
                            {DIFFICULTY_COPY.range(range)}
                        </LegendRow>
                    ))}
                </LegendList>
                <Typography variant="caption" component="p" color="text.secondary">
                    {DIFFICULTY_COPY.legendNote(puzzle.mode)}
                </Typography>
            </LegendPopover>
        </>
    );
};
