/**
 * The flip between the two boards. A switch of mode plays in two halves: the old board turns edge-on and the
 * mode changes, then the new board turns in. The provider keeps the phase and writes it on the root element, so the
 * board and the piece pool can react in CSS, with no prop on the way down.
 */

/** `out`: the old board turns away. `in`: the new board turns in. `idle`: no flip. */
export type ModeFlip = "idle" | "out" | "in";

/** Time for the old board to turn edge-on, in ms. */
export const FLIP_OUT_MS = 200;
/** Time for the new board to turn in, in ms. */
export const FLIP_IN_MS = 280;

/** Attribute of the root element that holds the phase. It is absent when there is no flip. */
export const FLIP_ATTRIBUTE = "data-mode-flip";

/** A selector for a style that applies in one phase (or in either phase) when the element is inside the root. */
export const duringFlip = (phase: "out" | "in" | "any"): string => (phase === "any"
    ? `html[${FLIP_ATTRIBUTE}] &`
    : `html[${FLIP_ATTRIBUTE}='${phase}'] &`);

/** The flip plays only where the browser can animate and the player did not ask for less motion. */
export const canFlip = (): boolean =>
    typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
