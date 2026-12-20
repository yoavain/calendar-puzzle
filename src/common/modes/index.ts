import type { Puzzle } from "../puzzle";
import { HARD_MODE } from "./hard";
import { NORMAL_MODE } from "./normal";
import type { Mode, ModeDefinition } from "./types";

export const MODES: Readonly<Record<Mode, ModeDefinition>> = { normal: NORMAL_MODE, hard: HARD_MODE };

/** The mode that a puzzle belongs to. */
export const modeOf = (puzzle: Puzzle): ModeDefinition => MODES[puzzle.mode];
