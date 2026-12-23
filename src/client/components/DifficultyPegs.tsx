import type React from "react";
import { MAX_DIFFICULTY, type Difficulty } from "../../common/difficulty/index";
import { DIFFICULTY_COPY } from "../copy/difficultyCopy";
import { Peg, PegStrip } from "./DifficultyPegs.styled";

const PEGS = Array.from({ length: MAX_DIFFICULTY }, (_, index) => index + 1);

/** The difficulty level as five pegs, filled from the left. */
export const DifficultyPegs: React.FC<{ level: Difficulty }> = ({ level }) => (
    <PegStrip role="img" aria-label={DIFFICULTY_COPY.level(level)}>
        {PEGS.map(peg => <Peg key={peg} isFilled={peg <= level} />)}
    </PegStrip>
);
