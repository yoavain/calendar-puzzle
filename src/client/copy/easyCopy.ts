import { MODES } from "../../common/modes";
import { EASY_GOAL_SENTENCE } from "./goalCopy";

const { easy } = MODES;

/** The easy section of How to play. It shows in every mode, so a Normal player learns about it. */
export const EASY_HELP_COPY = {
    title: "Easy mode",
    bullets: [
        `${EASY_GOAL_SENTENCE} The board has ${easy.height} rows and no months.`,
        `You place ${easy.pieceIds.length} pieces. Hints work the same way, with up to ${easy.maxHints} for each puzzle.`,
        `There are ${easy.totalPuzzles} puzzles, one for each day of the month. The easy mode has no streak.`
    ]
} as const;
