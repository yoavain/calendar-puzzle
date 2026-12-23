import type React from "react";
import Typography from "@mui/material/Typography";
import { difficultyOf } from "../../../common/difficulty/index";
import { WEEKDAYS } from "../../../common/consts";
import { puzzleOfDate, type HardPuzzle, type Puzzle } from "../../../common/puzzle";
import { DifficultyDots } from "../../components/DifficultyDots";
import { DIFFICULTY_COPY } from "../../copy/difficultyCopy";
import { formatDayName } from "../../copy/solveCopy";
import { DayFelt, DayTile } from "../../components/DatePicker.styled";
import type { DayStatus } from "../../components/DatePicker.styled";

interface WeekdayRowProps {
    month: number;
    day: number;
    /** The weekday that is chosen, 0-6 with Sunday as 0 */
    selected: number;
    onSelect: (weekday: number) => void;
    completed: readonly Puzzle[];
    played: readonly Puzzle[];
}

const hardOnly = (puzzles: readonly Puzzle[]): HardPuzzle[] =>
    puzzles.filter((puzzle): puzzle is HardPuzzle => puzzle.mode === "hard");

/**
 * The seven weekdays of one date, each with its solved or started mark.
 * A hard puzzle is a date and a weekday, so the date picker needs this row after the day grid.
 */
export const WeekdayRow: React.FC<WeekdayRowProps> = ({ month, day, selected, onSelect, completed, played }) => {
    // Gets the today colour
    const today = puzzleOfDate("hard", new Date()) as HardPuzzle;
    const solved = hardOnly(completed);
    const started = hardOnly(played);
    const has = (list: readonly HardPuzzle[], weekday: number) =>
        list.some(puzzle => puzzle.month === month && puzzle.day === day && puzzle.weekday === weekday);

    return (
        <>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mt: 2, mb: 1 }}>
                Weekday
            </Typography>
            <DayFelt role="group" aria-label={`Weekdays of ${formatDayName({ month, day })}`}>
                {WEEKDAYS.map((name, weekday) => {
                    const status: DayStatus = has(solved, weekday) ? "solved" : has(started, weekday) ? "started" : "none";
                    const isToday = today.month === month && today.day === day && today.weekday === weekday;
                    const isSelected = weekday === selected;
                    const difficulty = difficultyOf({ mode: "hard", month, day, weekday });
                    return (
                        <DayTile
                            key={name}
                            status={status}
                            isToday={isToday}
                            isSelected={isSelected}
                            aria-pressed={isSelected}
                            aria-label={[name, isToday ? "today" : "", status !== "none" ? status : "", DIFFICULTY_COPY.level(difficulty)].filter(Boolean).join(", ")}
                            onClick={() => onSelect(weekday)}
                        >
                            {name}
                            <DifficultyDots level={difficulty} />
                        </DayTile>
                    );
                })}
            </DayFelt>
        </>
    );
};
