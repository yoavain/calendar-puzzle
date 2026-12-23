import type React from "react";
import { useState } from "react";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { alpha, useTheme } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import StarIcon from "@mui/icons-material/Star";
import { toPuzzleDate } from "../../common/types";
import type { PuzzleDate } from "../../common/types";
import { difficultyOf, type Difficulty } from "../../common/difficulty/index";
import { DAYS_IN_MONTH, MONTHS, TOTAL_DATES, WEEKDAYS } from "../../common/consts";
import { MODES } from "../../common/modes/index";
import { latestWeekdayOf } from "../../common/progress/hard";
import { isSamePuzzle } from "../../common/puzzle";
import type { Puzzle } from "../../common/puzzle";
import { CLIENT_MODES } from "../modes/clientModes";
import { WeekdayRow } from "../modes/hard/WeekdayRow";
import { useUser } from "../context/UserContext";
import { useIsEmbedded } from "../context/EmbeddedContext";
import { EMBED_COPY } from "../copy/embedCopy";
import { TooltipDisabledWrapper } from "./TooltipDisabledWrapper";
import { DIFFICULTY_COPY } from "../copy/difficultyCopy";
import { formatDayName } from "../copy/solveCopy";
import { DifficultyDots } from "./DifficultyDots";
import {
    DayFelt,
    DayTile,
    DifficultyDot,
    EmptyTile,
    Legend,
    LegendItem,
    SolvedSwatch,
    StartedSwatch,
    TodayStatusMark,
    TodaySwatch
} from "./DatePicker.styled";
import type { DayStatus } from "./DatePicker.styled";

// Five rows of seven, the same shape for every month.
const DAY_GRID_CELLS = 35;

// Format date as DD/MM, with the weekday of a hard puzzle first
const formatDate = (puzzle: Puzzle): string => {
    const day = String(puzzle.day).padStart(2, "0");
    const month = String(puzzle.month + 1).padStart(2, "0");
    const weekday = CLIENT_MODES[puzzle.mode].weekdayOf(puzzle);
    return weekday === null ? `${day}/${month}` : `${WEEKDAYS[weekday]} ${day}/${month}`;
};

const describeDay = (month: number, day: number, isToday: boolean, status: DayStatus, difficulty: Difficulty | null): string => {
    const parts = [formatDayName({ month, day })];
    if (isToday) {
        parts.push("today");
    }
    if (status !== "none") {
        parts.push(status);
    }
    if (difficulty !== null) {
        parts.push(DIFFICULTY_COPY.level(difficulty));
    }
    return parts.join(", ");
};

interface DatePickerProps {
    currentDate: Puzzle;
    onDateChange: (puzzle: Puzzle) => void;
    fullWidth?: boolean;
    sx?: SxProps<Theme>;
}

export const DatePicker: React.FC<DatePickerProps> = ({ currentDate, onDateChange, fullWidth, sx }) => {
    const theme = useTheme();
    const { user, progress } = useUser();
    // The picker works in the mode of the puzzle that is on the board
    const clientMode = CLIENT_MODES[currentDate.mode];
    const { completed: completedDates, played: playedDates } = progress[currentDate.mode];
    // Puzzles of one date: 1, and 7 with a weekday
    const puzzlesPerDate = MODES[currentDate.mode].totalPuzzles / TOTAL_DATES;
    const isLoginRequired = !user;
    const isEmbedded = useIsEmbedded();
    const signInTooltip = isEmbedded ? EMBED_COPY.signInTooltip : "Sign in to select a different date";
    
    const [isOpen, setIsOpen] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState(currentDate.month);
    const [selectedDay, setSelectedDay] = useState(currentDate.day);
    const [selectedWeekday, setSelectedWeekday] = useState(clientMode.weekdayOf(currentDate) ?? 0);

    // The weekday that a date opens with: the one on the board for the date on the board, else its latest weekday
    const weekdayFor = (month: number, day: number): number => {
        const onBoard = currentDate.month === month && currentDate.day === day ? clientMode.weekdayOf(currentDate) : null;
        return onBoard ?? latestWeekdayOf({ month, day }, new Date());
    };

    // A date is solved when all of its puzzles are, and started when any of them is
    const isDateCompleted = (month: number, day: number) => {
        return completedDates.filter(d => d.month === month && d.day === day).length >= puzzlesPerDate;
    };

    const isDatePlayed = (month: number, day: number) => {
        return playedDates.some(d => d.month === month && d.day === day) || completedDates.some(d => d.month === month && d.day === day);
    };

    const isCurrentDateCompleted = completedDates.some(done => isSamePuzzle(done, currentDate));
    const isCurrentDatePlayed = playedDates.some(played => isSamePuzzle(played, currentDate));

    const handleOpen = () => {
        setSelectedMonth(currentDate.month);
        setSelectedDay(currentDate.day);
        setSelectedWeekday(clientMode.weekdayOf(currentDate) ?? 0);
        setIsOpen(true);
    };

    const handleClose = () => {
        setIsOpen(false);
    };

    const handleMonthChange = (month: number) => {
        setSelectedMonth(month);
        const maxDays = DAYS_IN_MONTH[month];
        const day = Math.min(selectedDay, maxDays);
        setSelectedDay(day);
        setSelectedWeekday(weekdayFor(month, day));
    };

    const handleDayClick = (day: number) => {
        setSelectedDay(day);
        setSelectedWeekday(weekdayFor(selectedMonth, day));
    };

    const handleConfirm = () => {
        const date = { month: selectedMonth, day: selectedDay };
        onDateChange(clientMode.puzzleWith(date, selectedWeekday));
        setIsOpen(false);
    };

    const today = toPuzzleDate(new Date());

    // Generate days array
    const daysInMonth = DAYS_IN_MONTH[selectedMonth];
    const days: number[] = [];
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(i);
    }
    const emptyCells = Array.from({ length: DAY_GRID_CELLS - daysInMonth }, (_, i) => daysInMonth + i + 1);

    const button = (
        <Button
            variant="contained"
            onClick={handleOpen}
            startIcon={<CalendarMonthIcon />}
            size="small"
            color={isCurrentDateCompleted ? "success" : "primary"}
            fullWidth={fullWidth}
            sx={[
                {
                    ...(isCurrentDatePlayed && !isCurrentDateCompleted && {
                        bgcolor: theme.game.extensionColor,
                        color: theme.palette.getContrastText(theme.game.extensionColor),
                        "&:hover": {
                            bgcolor: theme.game.extensionColor,
                            opacity: 0.9
                        }
                    })
                },
                ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
            ]}
            disabled={isLoginRequired}
        >
            {formatDate(currentDate)}
        </Button>
    );

    return (
        <>
            <Tooltip title={isLoginRequired ? signInTooltip : "Change date"} arrow>
                <TooltipDisabledWrapper disabled={isLoginRequired}>{button}</TooltipDisabledWrapper>
            </Tooltip>

            <Dialog 
                open={isOpen} 
                onClose={handleClose}
                maxWidth="xs"
                fullWidth
                slotProps={{
                    paper: {
                        sx: { userSelect: "none" }
                    }
                }}
            >
                <DialogTitle>
                    Select date
                </DialogTitle>
                
                <DialogContent>
                    {/* Month Selector */}
                    <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                        Month
                    </Typography>
                    <Grid container spacing={0.5} sx={{ mb: 2 }}>
                        {MONTHS.map((monthName, index) => {
                            // Check if the entire month is completed
                            const puzzlesInThisMonth = DAYS_IN_MONTH[index] * puzzlesPerDate;
                            const completedInMonth = completedDates.filter(d => d.month === index).length;
                            const isMonthFullyCompleted = completedInMonth === puzzlesInThisMonth;
                            
                            return (
                                <Grid size={2} key={monthName}>
                                    <Button
                                        fullWidth
                                        size="small"
                                        color={index === selectedMonth ? "primary" : "inherit"}
                                        variant={index === selectedMonth ? "contained" : "outlined"}
                                        onClick={() => handleMonthChange(index)}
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
                                                color: index === selectedMonth ? "inherit" : theme.game.starColor,
                                                filter: index === selectedMonth ? "none" : "drop-shadow(0px 0px 2px rgba(0,0,0,0.5))"
                                            }} />
                                        )}
                                    </Button>
                                </Grid>
                            );
                        })}
                    </Grid>

                    {/* Day Selector */}
                    <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                        Day
                    </Typography>
                    <DayFelt role="group" aria-label={`Days in ${MONTHS[selectedMonth]}`}>
                        {days.map(day => {
                            const status: DayStatus = isDateCompleted(selectedMonth, day)
                                ? "solved"
                                : isDatePlayed(selectedMonth, day) ? "started" : "none";
                            const isToday = selectedMonth === today.month && day === today.day;
                            const isSelected = day === selectedDay;
                            // With weekdays, a date has seven puzzles, and the weekday row shows their levels
                            const difficulty = clientMode.hasWeekdays
                                ? null
                                : difficultyOf(clientMode.puzzleWith({ month: selectedMonth, day }, 0));

                            return (
                                <DayTile
                                    key={day}
                                    status={status}
                                    isToday={isToday}
                                    isSelected={isSelected}
                                    aria-pressed={isSelected}
                                    aria-label={describeDay(selectedMonth, day, isToday, status, difficulty)}
                                    onClick={() => handleDayClick(day)}
                                >
                                    {day}
                                    {difficulty !== null && <DifficultyDots level={difficulty} />}
                                    {isToday && status !== "none" && <TodayStatusMark status={status} />}
                                </DayTile>
                            );
                        })}
                        {emptyCells.map(cell => <EmptyTile key={cell} aria-hidden="true" />)}
                    </DayFelt>
                    {clientMode.hasWeekdays && (
                        <WeekdayRow
                            month={selectedMonth}
                            day={selectedDay}
                            selected={selectedWeekday}
                            onSelect={setSelectedWeekday}
                            completed={completedDates}
                            played={playedDates}
                        />
                    )}
                    <Legend>
                        <LegendItem><SolvedSwatch />Solved</LegendItem>
                        <LegendItem><StartedSwatch />Started</LegendItem>
                        <LegendItem><TodaySwatch />Today</LegendItem>
                        <LegendItem><DifficultyDot /><DifficultyDot />{DIFFICULTY_COPY.label}</LegendItem>
                    </Legend>
                </DialogContent>

                <DialogActions>
                    <Button onClick={handleClose} color="inherit" variant="outlined">
                        Cancel
                    </Button>
                    <Button onClick={handleConfirm} variant="contained">
                        Play this date
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};
