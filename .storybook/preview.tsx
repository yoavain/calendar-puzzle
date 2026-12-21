import React from "react";
import type { Preview, Decorator } from "@storybook/react-vite";
import { StoryThemeProvider } from "../src/client/storybook/StoryThemeProvider";
import { MockUserProvider, MOCK_USER_REGULAR } from "../src/client/storybook/MockUserProvider";
import { EmbeddedContext } from "../src/client/context/EmbeddedContext";
import { ModeProvider } from "../src/client/modes/ModeContext";
import { installWoodGrain } from "../src/client/theme/wood";

installWoodGrain();

const withProviders: Decorator = (Story, context) => {
    const mode = context.globals["theme"] === "light" ? "light" : "dark";
    const {
        user = MOCK_USER_REGULAR,
        completedDates = [],
        playedDates = [],
        hardCompleted = [],
        hardPlayed = [],
        streakDays = [],
        loading = false,
        tokenBalance = 0
    } = context.parameters["userContext"] ?? {};
    return (
        <MockUserProvider
            user={user}
            completedDates={completedDates}
            playedDates={playedDates}
            hardCompleted={hardCompleted}
            hardPlayed={hardPlayed}
            streakDays={streakDays}
            loading={loading}
            tokenBalance={tokenBalance}
        >
            {/* The mode of a story is a parameter, and it is not remembered between stories */}
            <ModeProvider key={context.parameters["mode"] ?? "normal"} initialMode={context.parameters["mode"] ?? "normal"}>
                {/* Storybook shows each story in a frame, so set the value instead of the detection */}
                <EmbeddedContext.Provider value={context.parameters["embedded"] ?? false}>
                    <StoryThemeProvider mode={mode}>
                        <Story />
                    </StoryThemeProvider>
                </EmbeddedContext.Provider>
            </ModeProvider>
        </MockUserProvider>
    );
};

const preview: Preview = {
    decorators: [withProviders],
    initialGlobals: { theme: "dark" },
    globalTypes: {
        theme: {
            name: "Theme",
            toolbar: {
                icon: "circlehollow",
                items: [
                    { value: "light", icon: "sun", title: "Light" },
                    { value: "dark", icon: "moon", title: "Dark" }
                ],
                dynamicTitle: true
            }
        }
    },
    parameters: {
        backgrounds: { disable: true },
        actions: { argTypesRegex: "^on[A-Z].*" },
        layout: "centered"
    }
};
export default preview;
