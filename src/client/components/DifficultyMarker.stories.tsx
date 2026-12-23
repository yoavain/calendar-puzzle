import type { Meta, StoryObj } from "@storybook/react-vite";
import { DifficultyMarker } from "./DifficultyMarker";

const meta: Meta<typeof DifficultyMarker> = {
    title: "UI/DifficultyMarker",
    component: DifficultyMarker,
    parameters: { layout: "centered" }
};
export default meta;

type Story = StoryObj<typeof DifficultyMarker>;

export const HighestLevel: Story = {
    args: { puzzle: { mode: "normal", month: 9, day: 6 } }
};

export const MiddleLevel: Story = {
    args: { puzzle: { mode: "normal", month: 11, day: 19 } }
};

export const Hard: Story = {
    args: { puzzle: { mode: "hard", month: 3, day: 6, weekday: 1 } }
};
