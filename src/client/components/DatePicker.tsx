import type React from "react";
import { useState } from "react";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { toPuzzleDate } from "../../common/types";
import type { PuzzleDate } from "../../common/types";
import { difficultyOf, type Difficulty } from "../../common/difficulty/index";
import { DAYS_IN_MONTH, MAX_DAYS_IN_MONTH, MONTHS, WEEKDAYS } from "../../common/consts";
import { latestWeekdayOf } from "../../common/progress/hard";
import { calendarDateOf, isSameDay, isSamePuzzle } from "../../common/puzzle";
import type { Puzzle } from "../../common/puzzle";
import { CLIENT_MODES } from "../modes/clientModes";
import { WeekdayRow } from "../modes/hard/WeekdayRow";
import { useUser } from "../context/UserContext";
import { useIsEmbedded } from "../context/EmbeddedContext";
import { EMBED_COPY } from "../copy/embedCopy";
import { TooltipDisabledWrapper } from "./TooltipDisabledWrapper";
import { DIFFICULTY_COPY } from "../copy/difficultyCopy";
import { formatDayName, formatShortDate } from "../copy/solveCopy";
import { DifficultyDots } from "./DifficultyDots";
import { MonthGrid } from "./MonthGrid";
import {
    DateLabel,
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

// Format date as DD/MM, with the weekday of a hard puzzle first. An easy puzzle is "Day 5"
const formatDate = (puzzle: Puzzle): string => {
    const weekday = CLIENT_MODES[puzzle.mode].weekdayOf(puzzle);
    return weekday === null ? formatShortDate(puzzle) : `${WEEKDAYS[weekday]} ${formatShortDate(puzzle)}`;
};

const describeDay = (date: { month?: number; day: number }, isToday: boolean, status: DayStatus, difficulty: Difficulty | null): string => {
    const parts = [formatDayName(date)];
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
    const puzzlesPerDate = clientMode.hasWeekdays ? WEEKDAYS.length : 1;
    const isLoginRequired = !user;
    const isEmbedded = useIsEmbedded();
    const signInTooltip = isEmbedded ? EMBED_COPY.signInTooltip : `Sign in to select a different ${clientMode.hasMonths ? "date" : "day"}`;
    
    const [isOpen, setIsOpen] = useState(false);
    // Without months in the mode, the month is not shown and names nothing
    const [selectedMonth, setSelectedMonth] = useState(() => calendarDateOf(currentDate, new Date()).month);
    const [selectedDay, setSelectedDay] = useState(currentDate.day);
    const [selectedWeekday, setSelectedWeekday] = useState(clientMode.weekdayOf(currentDate) ?? 0);

    // The weekday that a date opens with: the one on the board for the date on the board, else its latest weekday
    const weekdayFor = (month: number, day: number): number => {
        const onBoard = isSameDay(currentDate, { month, day }) ? clientMode.weekdayOf(currentDate) : null;
        return onBoard ?? latestWeekdayOf({ month, day }, new Date());
    };

    // A date is solved when all of its puzzles are, and started when any of them is
    const isDateCompleted = (month: number, day: number) => {
        return completedDates.filter(done => isSameDay(done, { month, day })).length >= puzzlesPerDate;
    };

    const isDatePlayed = (month: number, day: number) => {
        return [...playedDates, ...completedDates].some(puzzle => isSameDay(puzzle, { month, day }));
    };

    const isCurrentDateCompleted = completedDates.some(done => isSamePuzzle(done, currentDate));
    const isCurrentDatePlayed = playedDates.some(played => isSamePuzzle(played, currentDate));

    const handleOpen = () => {
        setSelectedMonth(calendarDateOf(currentDate, new Date()).month);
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
    const daysInMonth = clientMode.hasMonths ? DAYS_IN_MONTH[selectedMonth] : MAX_DAYS_IN_MONTH;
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
            {fullWidth ? formatDate(currentDate) : <DateLabel>{formatDate(currentDate)}</DateLabel>}
        </Button>
    );

    return (
        <>
            <Tooltip title={isLoginRequired ? signInTooltip : clientMode.hasMonths ? "Change date" : "Change day"} arrow>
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
                    {clientMode.hasMonths ? "Select date" : "Select day"}
                </DialogTitle>
                
                <DialogContent>
                    {clientMode.hasMonths && (
                        <>
                            <MonthGrid
                                selected={selectedMonth}
                                onSelect={handleMonthChange}
                                completed={completedDates}
                                puzzlesPerDate={puzzlesPerDate}
                            />
                            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                                Day
                            </Typography>
                        </>
                    )}

                    {/* Day Selector */}
                    <DayFelt role="group" aria-label={clientMode.hasMonths ? `Days in ${MONTHS[selectedMonth]}` : "Days"}>
                        {days.map(day => {
                            const status: DayStatus = isDateCompleted(selectedMonth, day)
                                ? "solved"
                                : isDatePlayed(selectedMonth, day) ? "started" : "none";
                            const isToday = day === today.day && (!clientMode.hasMonths || selectedMonth === today.month);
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
                                    aria-label={describeDay(clientMode.hasMonths ? { month: selectedMonth, day } : { day }, isToday, status, difficulty)}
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
                        {clientMode.hasMonths ? "Play this date" : "Play this day"}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};
