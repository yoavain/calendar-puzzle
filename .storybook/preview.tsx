import React from "react";
import type { Preview, Decorator } from "@storybook/react-vite";
import { StoryThemeProvider } from "../src/client/storybook/StoryThemeProvider";
import { MockUserProvider, MOCK_USER_REGULAR } from "../src/client/storybook/MockUserProvider";
import { EmbeddedContext } from "../src/client/context/EmbeddedContext";

const withProviders: Decorator = (Story, context) => {
    const mode = context.globals["theme"] === "light" ? "light" : "dark";
    const {
        user = MOCK_USER_REGULAR,
        completedDates = [],
        playedDates = [],
        loading = false,
        tokenBalance = 0
    } = context.parameters["userContext"] ?? {};
    return (
        <MockUserProvider user={user} completedDates={completedDates} playedDates={playedDates} loading={loading} tokenBalance={tokenBalance}>
            {/* Storybook shows each story in a frame, so set the value instead of the detection */}
            <EmbeddedContext.Provider value={context.parameters["embedded"] ?? false}>
                <StoryThemeProvider mode={mode}>
                    <Story />
                </StoryThemeProvider>
            </EmbeddedContext.Provider>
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
