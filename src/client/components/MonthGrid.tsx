import type React from "react";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import StarIcon from "@mui/icons-material/Star";
import { alpha, useTheme } from "@mui/material/styles";
import { DAYS_IN_MONTH, MONTHS } from "../../common/consts";
import type { Puzzle } from "../../common/puzzle";

interface MonthGridProps {
    /** The month that is chosen, 0-11 */
    selected: number;
    onSelect: (month: number) => void;
    completed: readonly Puzzle[];
    /** Puzzles of one date: 1, and 7 with a weekday */
    puzzlesPerDate: number;
}

/** The month part of the date picker. A month with every puzzle solved has a star. */
export const MonthGrid: React.FC<MonthGridProps> = ({ selected, onSelect, completed, puzzlesPerDate }) => {
    const theme = useTheme();

    return (
        <>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                Month
            </Typography>
            <Grid container spacing={0.5} sx={{ mb: 2 }}>
                {MONTHS.map((monthName, index) => {
                    // Check if the entire month is completed
                    const puzzlesInThisMonth = DAYS_IN_MONTH[index] * puzzlesPerDate;
                    const completedInMonth = completed.filter(d => "month" in d && d.month === index).length;
                    const isMonthFullyCompleted = completedInMonth === puzzlesInThisMonth;

                    return (
                        <Grid size={2} key={monthName}>
                            <Button
                                fullWidth
                                size="small"
                                color={index === selected ? "primary" : "inherit"}
                                variant={index === selected ? "contained" : "outlined"}
                                onClick={() => onSelect(index)}
                                sx={{
                                    minWidth: 0,
                                    borderColor: alpha(theme.palette.text.primary, 0.23),
                                    px: 0.5,
                                    fontSize: theme.game.fontSize.xs,
                                    position: "relative",
                                    overflow: "hidden" // Ensure star doesn't spill out
                                }}
                            >
                                {monthName}
                                {isMonthFullyCompleted && (
                                    <StarIcon sx={{
                                        position: "absolute",
                                        top: 0,
                                        right: 0,
                                        fontSize: theme.game.fontSize.xs,
                                        color: index === selected ? "inherit" : theme.game.starColor,
                                        filter: index === selected ? "none" : "drop-shadow(0px 0px 2px rgba(0,0,0,0.5))"
                                    }} />
                                )}
                            </Button>
                        </Grid>
                    );
                })}
            </Grid>
        </>
    );
};
