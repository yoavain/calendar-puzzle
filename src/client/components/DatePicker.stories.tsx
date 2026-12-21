import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatePicker } from "./DatePicker";
import { toPuzzleDate } from "../../common/types";
import { STORY_PUZZLE, STORY_HARD_PUZZLE, MOCK_COMPLETED_DATES, MOCK_PLAYED_DATES, MOCK_HARD_COMPLETED, MOCK_HARD_PLAYED } from "../storybook/mockData";
import { MOCK_USER_REGULAR } from "../storybook/MockUserProvider";

const meta: Meta<typeof DatePicker> = {
    title: "UI/DatePicker",
    component: DatePicker,
    parameters: { layout: "centered" }
};
export default meta;

type Story = StoryObj<typeof DatePicker>;

export const WithHistory: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: MOCK_COMPLETED_DATES,
            playedDates: MOCK_PLAYED_DATES
        }
    },
    render: () => (
        <DatePicker
            currentDate={STORY_PUZZLE}
            onDateChange={() => {}}
        />
    )
};

const TODAY = toPuzzleDate(new Date());

/** A solved today stays yellow, with a small green mark for its status. */
export const TodaySolved: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: [TODAY],
            playedDates: [TODAY]
        }
    },
    render: () => (
        <DatePicker
            currentDate={{ mode: "normal", ...TODAY }}
            onDateChange={() => {}}
        />
    )
};

/** A started today stays yellow, with a small violet mark for its status. */
export const TodayStarted: Story = {
    parameters: {
        userContext: {
            user: MOCK_USER_REGULAR,
            completedDates: [],
            playedDates: [TODAY]
        }
    },
    render: () => (
        <DatePicker
            currentDate={{ mode: "normal", ...TODAY }}
            onDateChange={() => {}}
        />
    )
};

export const Anonymous: Story = {
    parameters: {
        userContext: {
            user: null,
            completedDates: [],
            playedDates: []
        }
    },
    render: () => (
        <DatePicker
            currentDate={STORY_PUZZLE}
            onDateChange={() => {}}
        />
    )
};

/** The hard picker: after the day grid, the seven weekdays of the date with their marks. */
export const Hard: Story = {
    parameters: {
        mode: "hard",
        userContext: {
            user: MOCK_USER_REGULAR,
            hardCompleted: MOCK_HARD_COMPLETED,
            hardPlayed: MOCK_HARD_PLAYED
        }
    },
    render: () => (
        <DatePicker
            currentDate={STORY_HARD_PUZZLE}
            onDateChange={() => {}}
        />
    )
};
