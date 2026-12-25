import type { Difficulty, DifficultyRange } from "../../common/difficulty/index";
import { MAX_DIFFICULTY } from "../../common/difficulty/index";
import type { Mode } from "../../common/modes/types";

const formatCount = (count: number): string => count.toLocaleString("en-US");

/** What the footer compares a puzzle with. */
const COMPARED_WITH: Readonly<Record<Mode, string>> = {
    easy: "Easy days",
    normal: "Normal dates",
    hard: "Hard puzzles"
};

export const DIFFICULTY_COPY = {
    label: "Difficulty",
    /** The level in words, for screen readers. */
    level: (level: Difficulty) => `Difficulty ${level} of ${MAX_DIFFICULTY}`,
    legendTitle: (modeLabel: string) => `Difficulty in ${modeLabel}`,
    range: ({ from, to }: DifficultyRange): string => {
        if (from === null) {
            return `Under ${formatCount((to ?? 0) + 1)} solutions`;
        }
        return to === null ? `${formatCount(from)} or more` : `${formatCount(from)} to ${formatCount(to)}`;
    },
    legendNote: (mode: Mode) => `Compared with other ${COMPARED_WITH[mode]}. Fewer solutions usually means harder.`,
    help: "The brass pegs show the difficulty of the puzzle. Press them to see what each level means."
};
