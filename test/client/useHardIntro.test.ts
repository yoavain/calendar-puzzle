/**
 * @jest-environment jsdom
 */
import { act, renderHook } from "@testing-library/react";
import { useHardIntro } from "../../src/client/layouts/common/useHardIntro";
import { forgetHardIntroFlagAtLoad, HARD_INTRO_KEY } from "../../src/client/hooks/hardIntroFlag";
import type { UserSettings } from "../../src/common/restTypes";
import { isFramed } from "../../src/client/context/EmbeddedContext";

jest.mock("../../src/client/context/EmbeddedContext", () => ({ isFramed: jest.fn(() => false) }));

const user = { id: "u1", isAdmin: false };

interface Options {
    user?: typeof user | null;
    userLoading?: boolean;
    settings?: UserSettings;
    savingPaused?: boolean;
    offersHardMode?: boolean;
    isHardMode?: boolean;
}

const renderIntro = (options: Options = {}) => {
    const onSeen = jest.fn();
    const hook = renderHook((props: Options) => useHardIntro({
        user: null,
        userLoading: false,
        settings: {},
        savingPaused: false,
        offersHardMode: true,
        isHardMode: false,
        onSeen,
        ...props
    }), { initialProps: options });
    return { ...hook, onSeen };
};

const storedFlag = () => localStorage.getItem(HARD_INTRO_KEY);

describe("useHardIntro", () => {
    beforeEach(() => {
        localStorage.clear();
        forgetHardIntroFlagAtLoad();
    });

    describe("a guest", () => {
        it("does not see it on the first visit, and the browser remembers the visit", () => {
            const { result } = renderIntro();

            expect(result.current.isRequested).toBe(false);
            expect(storedFlag()).toBe("visited");
        });

        it("sees it on the next visit of a browser that has a saved board from before the announcement", () => {
            localStorage.setItem("calendar-puzzle-session", "{}");

            expect(renderIntro().result.current.isRequested).toBe(true);
        });

        it("does not show it to a second copy of the app on the same page load", () => {
            renderIntro();

            expect(renderIntro().result.current.isRequested).toBe(false);
        });

        it("keeps it closed when the layout restarts after it was closed", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");
            const first = renderIntro();
            act(() => first.result.current.close());

            expect(renderIntro().result.current.isRequested).toBe(false);
        });

        it("sees it on the second visit", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");

            expect(renderIntro().result.current.isRequested).toBe(true);
        });

        it("does not see it again once it was closed", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");
            const first = renderIntro();

            act(() => first.result.current.close());

            expect(first.result.current.isRequested).toBe(false);
            expect(storedFlag()).toBe("seen");
            forgetHardIntroFlagAtLoad();
            expect(renderIntro().result.current.isRequested).toBe(false);
        });

        it("does not call the account when it closes", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");
            const { result, onSeen } = renderIntro();

            act(() => result.current.close());

            expect(onSeen).not.toHaveBeenCalled();
        });
    });

    describe("a signed-in player", () => {
        it("sees it when neither the account nor the browser has seen it", () => {
            const { result } = renderIntro({ user, settings: { tokenIntroSeen: true } });

            expect(result.current.isRequested).toBe(true);
        });

        it("stores the closed announcement in the account and in the browser", () => {
            const { result, onSeen } = renderIntro({ user, settings: { tokenIntroSeen: true } });

            act(() => result.current.close());

            expect(onSeen).toHaveBeenCalledTimes(1);
            expect(storedFlag()).toBe("seen");
        });

        it("waits for the next visit when the account is new and the token introduction comes first", () => {
            const { result } = renderIntro({ user, settings: {} });

            expect(result.current.isRequested).toBe(false);
        });

        it("does not see it when the account has seen it", () => {
            const { result } = renderIntro({ user, settings: { tokenIntroSeen: true, hardIntroSeen: true } });

            expect(result.current.isRequested).toBe(false);
        });

        it("keeps it closed in this browser when the account has seen it", () => {
            renderIntro({ user, settings: { tokenIntroSeen: true, hardIntroSeen: true } });

            expect(storedFlag()).toBe("seen");
        });

        it("does not see it when the browser has seen it as a guest", () => {
            localStorage.setItem(HARD_INTRO_KEY, "seen");
            const { result } = renderIntro({ user, settings: { tokenIntroSeen: true } });

            expect(result.current.isRequested).toBe(false);
        });

        it("waits while the session loads, and while saving is paused", () => {
            const { result, rerender } = renderIntro({ user, settings: { tokenIntroSeen: true }, userLoading: true });
            expect(result.current.isRequested).toBe(false);

            rerender({ user, settings: { tokenIntroSeen: true }, savingPaused: true });
            expect(result.current.isRequested).toBe(false);

            rerender({ user, settings: { tokenIntroSeen: true } });
            expect(result.current.isRequested).toBe(true);
        });
    });

    describe("a player of the hard mode", () => {
        it("does not see it, and the browser and the account count it as seen", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");
            const { result, onSeen } = renderIntro({ user, settings: { tokenIntroSeen: true }, offersHardMode: false, isHardMode: true });

            expect(result.current.isRequested).toBe(false);
            expect(storedFlag()).toBe("seen");
            expect(onSeen).toHaveBeenCalledTimes(1);
        });
    });

    describe("a player of the easy mode", () => {
        it("does not see it there, and sees it after a switch to a mode that offers the hard mode", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");
            const { result, onSeen } = renderIntro({ user, settings: { tokenIntroSeen: true }, offersHardMode: false });

            expect(result.current.isRequested).toBe(false);
            expect(storedFlag()).toBe("visited");
            expect(onSeen).not.toHaveBeenCalled();

            // The switch restarts the layout, so the hook mounts again
            expect(renderIntro({ user, settings: { tokenIntroSeen: true } }).result.current.isRequested).toBe(true);
        });
    });

    describe("in a frame on another site", () => {
        afterEach(() => {
            jest.mocked(isFramed).mockReturnValue(false);
        });

        it("never shows it", () => {
            localStorage.setItem(HARD_INTRO_KEY, "visited");
            jest.mocked(isFramed).mockReturnValue(true);

            expect(renderIntro().result.current.isRequested).toBe(false);
        });
    });
});
