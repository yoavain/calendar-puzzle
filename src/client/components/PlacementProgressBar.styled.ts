import { keyframes, styled } from "@mui/material/styles";
import Box from "@mui/material/Box";
import { NO_NEIGHBOURS, woodPieceCell } from "../theme/wood";

/** Time from one segment to the next, for segments that appear together. */
export const SEGMENT_GROW_MS = 150;

/** Time for a block to drop into the groove. */
const SEGMENT_DROP_MS = 420;

// Only the start is set, so a block lands on its own resting style.
const segmentDrop = keyframes`
    0% { opacity: 0; transform: translateY(-34px) scale(1.15); }
    60% { opacity: 1; }
`;

/** Tint of an empty slot against the dark groove. */
const SLOT_TINT = "rgba(255, 226, 190, 0.13)";

// A groove cut in the wood of the board. It does not clip: a block drops in from above it.
// `--segment-count` holds the number of pieces. The background repeats one faint slot per piece, with the same 1px
// inset as a block, so a block covers its slot.
export const SegmentTrack = styled(Box)(({ theme }) => ({
    position: "relative",
    display: "flex",
    height: 25,
    boxSizing: "border-box",
    padding: 1,
    border: `3px solid ${theme.game.wood.plate}`,
    borderRadius: 9,
    backgroundColor: theme.game.wood.recess,
    backgroundImage: `linear-gradient(to right, transparent 1px, ${SLOT_TINT} 1px calc(100% - 1px), transparent calc(100% - 1px))`,
    backgroundSize: "calc(100% / var(--segment-count, 8)) 100%",
    backgroundOrigin: "content-box",
    backgroundClip: "content-box, border-box",
    boxShadow: [
        "inset 0 3px 6px rgba(0,0,0,0.75)",
        "0 1px 0 rgba(255,226,190,0.35)",
        "0 3px 8px rgba(0,0,0,0.35)",
        `0 0 0 1px ${theme.game.wood.plateEdge}`
    ].join(", "),
    // The segments are empty block boxes: without this, a click drops a
    // blinking text caret into them.
    userSelect: "none",
    WebkitUserSelect: "none"
}));

export interface SegmentProps {
    pieceColor: string;
    pieceId: number;
    /** Place of the block in the groove. It picks another part of the grain. */
    grainSlot: number;
}

// One slot per piece: 8 pieces -> 12.5% each. The transparent border separates neighbours.
// The per-segment `--segment-delay` makes a batch of blocks drop left to right;
// `backwards` keeps a waiting block hidden until its turn.
export const Segment = styled(Box, {
    shouldForwardProp: (prop) => prop !== "pieceColor" && prop !== "pieceId" && prop !== "grainSlot"
})<SegmentProps>(({ pieceColor, pieceId, grainSlot }) => ({
    ...woodPieceCell(pieceColor, pieceId, grainSlot, 0, "50px", NO_NEIGHBOURS),
    flex: "0 0 calc(100% / var(--segment-count, 8))",
    boxSizing: "border-box",
    border: "1px solid transparent",
    backgroundClip: "padding-box",
    borderRadius: 5,
    animation: `${segmentDrop} ${SEGMENT_DROP_MS}ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards`,
    animationDelay: "var(--segment-delay, 0ms)",
    "@media (prefers-reduced-motion: reduce)": {
        animation: "none"
    }
}));
