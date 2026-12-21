import type { Meta, StoryObj } from "@storybook/react-vite";
import { SolvedTodayNotice } from "./SolvedTodayNotice";

const meta: Meta<typeof SolvedTodayNotice> = {
    title: "UI/SolvedTodayNotice",
    component: SolvedTodayNotice,
    parameters: { layout: "fullscreen" }
};
export default meta;

type Story = StoryObj<typeof SolvedTodayNotice>;

export const Open: Story = {
    args: {
        open: true,
        nextDate: { mode: "normal", month: 1, day: 19 },
        onPlay: () => {},
        onClose: () => {}
    }
};
