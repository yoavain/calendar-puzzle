import type React from "react";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { MODES } from "../../common/modes";
import { PIECE_IDS } from "../../common/pieceData";
import type { PieceId } from "../../common/pieceData";
import { getPieceColor } from "../utils/pieceColors";
import { PlacementProgressBar } from "./PlacementProgressBar";

const meta: Meta<typeof PlacementProgressBar> = {
    title: "UI/PlacementProgressBar",
    component: PlacementProgressBar,
    parameters: { layout: "centered" },
    // The centered layout shrinks a story to its content, and the bar has only percentage widths.
    // ProgressContainer still caps the bar at the board width.
    decorators: [Story => <div style={{ width: 480 }}><Story /></div>]
};
export default meta;

type Story = StoryObj<typeof PlacementProgressBar>;

export const Empty: Story = {
    args: { order: [] }
};

export const ThreePieces: Story = {
    args: { order: [6, 2, 8] }
};

export const SevenPieces: Story = {
    args: { order: [6, 2, 8, 1, 4, 3, 7] }
};

export const Complete: Story = {
    args: { order: [6, 2, 8, 1, 4, 3, 7, 5] }
};

/** The hard mode has 10 pieces, so the groove has 10 slots. */
export const HardMode: Story = {
    args: { order: MODES.hard.pieceIds.slice(0, 3), total: MODES.hard.pieceIds.length }
};

/** Click a piece to place it (appends) or take it off the board (removes). */
const PlaygroundDemo: React.FC = () => {
    const [order, setOrder] = useState<PieceId[]>([]);
    const toggle = (id: PieceId) =>
        setOrder(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));

    return (
        <Stack spacing={1}>
            <PlacementProgressBar order={order} />
            <Stack direction="row" spacing={0.5} sx={{ justifyContent: "center" }}>
                {PIECE_IDS.map(id => (
                    <Button
                        key={id}
                        size="small"
                        variant={order.includes(id) ? "outlined" : "contained"}
                        onClick={() => toggle(id)}
                        sx={{ minWidth: 32, px: 0, bgcolor: order.includes(id) ? undefined : getPieceColor(id) }}
                    >
                        {id}
                    </Button>
                ))}
            </Stack>
        </Stack>
    );
};

export const Playground: Story = {
    render: () => <PlaygroundDemo />
};
