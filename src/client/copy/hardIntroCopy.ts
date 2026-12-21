import { MODES } from "../../common/modes";
import { HARD_GOAL_SENTENCE } from "./goalCopy";

const hard = MODES.hard;
const normal = MODES.normal;
const newPieceCount = hard.pieceIds.filter(id => !normal.pieceIds.includes(id)).length;

/** User-facing strings of the hard mode announcement and the hard section of How to play. */
export const HARD_INTRO_COPY = {
    title: "Hard mode is here",
    intro: "A bigger board with a weekday, and more pieces. Every puzzle still has a solution.",
    normalCaption: `Normal: ${normal.pieceIds.length} pieces`,
    hardCaption: `Hard: ${hard.pieceIds.length} pieces and a weekday`,
    points: [
        HARD_GOAL_SENTENCE,
        `${hard.totalPuzzles.toLocaleString("en-US")} puzzles: every date comes with all 7 weekdays.`
    ],
    switchLine: "Switch between Normal and Hard at the top of the game, at any time.",
    tryHard: "Try Hard",
    notNow: "Not now"
} as const;

/** The hard section of How to play. It shows in both modes, so a Normal player learns about the other one. */
export const HARD_HELP_COPY = {
    title: "Hard mode",
    bullets: [
        `${HARD_GOAL_SENTENCE} The board has ${hard.height} rows.`,
        `You place ${hard.pieceIds.length} pieces, ${newPieceCount} of them new. Hints work the same way, with up to ${hard.maxHints} for each puzzle.`,
        `There are ${hard.totalPuzzles.toLocaleString("en-US")} puzzles: ${hard.totalPuzzles / 366} for each date, one for each weekday.`,
        "Your streak counts the real days on which you solve the puzzle of that day. Use the Normal / Hard switch at the top to change mode."
    ]
} as const;
