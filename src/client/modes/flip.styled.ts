import { keyframes } from "@emotion/react";
import { duringFlip, FLIP_IN_MS, FLIP_OUT_MS } from "./flip";

const flipFadeOut = keyframes`
    from { opacity: 1; }
    to { opacity: 0; }
`;

const flipFadeIn = keyframes`
    from { opacity: 0; }
    to { opacity: 1; }
`;

/** Style for a part of the page that changes with the mode: it fades with the board, and takes no input while the board turns. */
export const flipFade = {
    [duringFlip("out")]: { animation: `${flipFadeOut} ${FLIP_OUT_MS}ms ease-in forwards` },
    [duringFlip("in")]: { animation: `${flipFadeIn} ${FLIP_IN_MS}ms ease-out both` },
    [duringFlip("any")]: { pointerEvents: "none" }
} as const;
