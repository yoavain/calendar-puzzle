import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatsModal } from "./StatsModal";
import { MOCK_COMPLETED_DATES, MOCK_PLAYED_DATES, MOCK_HARD_COMPLETED, MOCK_HARD_PLAYED, MOCK_STREAK_DAYS, STORY_PUZZLE, STORY_HARD_PUZZLE } from "../storybook/mockData";
import { MOCK_USER_REGULAR } from "../storybook/MockUserProvider";

const meta: Meta<typeof StatsModal> = {
    title: "Dialogs/StatsModal",
    component: StatsModal,
    parameters: { layout: "fullscreen" }
};
export default meta;

type Story = StoryObj<typeof StatsModal>;

export const WithStats: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: MOCK_COMPLETED_DATES,
            playedDates: MOCK_PLAYED_DATES
        }
    },
    render: () => <StatsModal open={true} onClose={() => {}} />
};

/** Opened by a solve: it names the date and offers the next one. */
export const JustSolved: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: MOCK_COMPLETED_DATES,
            playedDates: MOCK_PLAYED_DATES
        }
    },
    render: () => (
        <StatsModal
            open={true}
            onClose={() => {}}
            solveResult={{ solvedDate: STORY_PUZZLE, nextDate: { mode: "normal", month: 1, day: 19 } }}
            onPlayNext={() => {}}
        />
    )
};

/** The last date of the year: there's nothing to offer, and Close leads to Year Complete. */
export const SolvedLastDate: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: MOCK_COMPLETED_DATES,
            playedDates: MOCK_PLAYED_DATES
        }
    },
    render: () => <StatsModal open={true} onClose={() => {}} solveResult={{ solvedDate: STORY_PUZZLE, nextDate: null }} />
};

export const NoHistory: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: [],
            playedDates: []
        }
    },
    render: () => <StatsModal open={true} onClose={() => {}} />
};

/** The hard statistics: the streak counts real days, and the total is of 2,562 puzzles. */
export const Hard: Story = {
    parameters: {
        mode: "hard",
        userContext: {
            user: MOCK_USER_REGULAR,
            hardCompleted: MOCK_HARD_COMPLETED,
            hardPlayed: MOCK_HARD_PLAYED,
            streakDays: MOCK_STREAK_DAYS
        }
    },
    render: () => <StatsModal open={true} onClose={() => {}} />
};

/** Opened by a hard solve: it names the weekday, and offers the most recent puzzle that is not solved. */
export const HardJustSolved: Story = {
    parameters: {
        mode: "hard",
        userContext: {
            user: MOCK_USER_REGULAR,
            hardCompleted: MOCK_HARD_COMPLETED,
            hardPlayed: MOCK_HARD_PLAYED,
            streakDays: MOCK_STREAK_DAYS
        }
    },
    render: () => (
        <StatsModal
            open={true}
            onClose={() => {}}
            solveResult={{ solvedDate: STORY_HARD_PUZZLE, nextDate: { mode: "hard", month: 11, day: 20, weekday: 0 } }}
            onPlayNext={() => {}}
        />
    )
};
