import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { HardIntroDialog } from "./HardIntroDialog";

const meta: Meta<typeof HardIntroDialog> = {
    title: "Dialogs/HardIntroDialog",
    component: HardIntroDialog,
    parameters: { layout: "fullscreen" }
};
export default meta;

type Story = StoryObj<typeof HardIntroDialog>;

export const Default: Story = {
    render: () => <HardIntroDialog open={true} onTry={() => {}} onClose={() => {}} />
};
