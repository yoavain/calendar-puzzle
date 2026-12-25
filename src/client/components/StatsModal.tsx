import type React from "react";
import DialogTitle from "@mui/material/DialogTitle";
import { BaseDialog } from "./BaseDialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import { DifficultyPegs } from "./DifficultyPegs";
import { ProgressBarWithLabel } from "./ProgressBarWithLabel";
import { useUser } from "../context/UserContext.js";
import { difficultyOf } from "../../common/difficulty/index";
import { MODES } from "../../common/modes/index";
import type { Puzzle } from "../../common/puzzle";
import { CLIENT_MODES } from "../modes/clientModes";
import { useMode } from "../modes/ModeContext";
import { DIFFICULTY_COPY } from "../copy/difficultyCopy";
import { SOLVE_COPY } from "../copy/solveCopy";
import type { SolveResult } from "../layouts/common/useGameModals";

interface StatsModalProps {
    open: boolean;
    onClose: () => void;
    /** Set when a solve opened the dialog. */
    solveResult?: SolveResult | null;
    onPlayNext?: (puzzle: Puzzle) => void;
}

interface StatItemProps {
    value: string | number;
    label: string;
}

const StatItem: React.FC<StatItemProps> = ({ value, label }) => (
    <Box sx={{ textAlign: "center", p: 1 }}>
        <Typography variant="h4" component="div" sx={{ fontWeight: "bold" }}>
            {value}
        </Typography>
        <Typography variant="caption" sx={{ textTransform: "uppercase", color: "text.secondary" }}>
            {label}
        </Typography>
    </Box>
);

export const StatsModal: React.FC<StatsModalProps> = ({ open, onClose, solveResult, onPlayNext }) => {
    const { mode } = useMode();
    const { progress, streakDays } = useUser();
    const { completed: completedDates, played: playedDates } = progress[mode];
    const clientMode = CLIENT_MODES[mode];
    const totalPuzzles = MODES[mode].totalPuzzles;
    const playedCount = playedDates.length;

    const streaks = clientMode.streaks?.(completedDates, streakDays, new Date()) ?? null;
    // Four numbers in a row, or two without a streak
    const statSize = streaks ? 3 : 6;
    const winPercent = playedCount > 0 ? Math.round((completedDates.length / playedCount) * 100) : 0;
    const nextDate = solveResult?.nextDate ?? null;

    return (
        <BaseDialog open={open} onClose={onClose}>
            <DialogTitle>
                {solveResult ? SOLVE_COPY.solvedTitle(solveResult.solvedDate) : clientMode.statsTitle}
            </DialogTitle>
            <DialogContent>
                {solveResult && (
                    <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 1.25, mb: 1.5 }}>
                        <Typography sx={{ fontWeight: 500 }}>{DIFFICULTY_COPY.label}</Typography>
                        <DifficultyPegs level={difficultyOf(solveResult.solvedDate)} />
                    </Box>
                )}
                <Grid container spacing={1} sx={{ mb: 2 }}>
                    <Grid size={statSize}>
                        <StatItem value={playedCount} label="Played" />
                    </Grid>
                    <Grid size={statSize}>
                        <StatItem value={winPercent} label="Solved %" />
                    </Grid>
                    {streaks && (
                        <>
                            <Grid size={statSize}>
                                <StatItem value={streaks.current} label="Current Streak" />
                            </Grid>
                            <Grid size={statSize}>
                                <StatItem value={streaks.max} label="Max Streak" />
                            </Grid>
                        </>
                    )}
                </Grid>

                <Box sx={{ mt: 3, mb: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: "bold", mb: 1, textAlign: "center" }}>
                        Overall progress
                    </Typography>
                    <ProgressBarWithLabel
                        value={(completedDates.length / totalPuzzles) * 100}
                        label={`${completedDates.length} / ${totalPuzzles}`}
                        ariaLabel="Overall completion progress"
                    />
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="inherit" variant="outlined">
                    Close
                </Button>
                {nextDate && onPlayNext && (
                    <Button onClick={() => onPlayNext(nextDate)} color="primary" variant="contained" autoFocus>
                        {SOLVE_COPY.playDate(nextDate)}
                    </Button>
                )}
            </DialogActions>
        </BaseDialog>
    );
};
