import type React from "react";
import type { Difficulty } from "../../common/difficulty/index";
import { DifficultyDot, DifficultyDotRow } from "./DatePicker.styled";

/** One dot for each level of difficulty, at the bottom of a date picker tile. The label of the tile says the level. */
export const DifficultyDots: React.FC<{ level: Difficulty }> = ({ level }) => (
    <DifficultyDotRow aria-hidden="true">
        {Array.from({ length: level }, (_, index) => <DifficultyDot key={index} />)}
    </DifficultyDotRow>
);
