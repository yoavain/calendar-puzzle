/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { TokenFlight } from "../../src/client/components/TokenFlight";
import { lightTheme } from "../../src/client/theme/theme";

const setReducedMotion = (reduce: boolean) => {
    window.matchMedia = ((query: string) => ({
        matches: reduce && query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
    })) as unknown as typeof window.matchMedia;
};

/** Both ends of the flight on screen, and an animation that can start. Without them the token lands at once. */
const showFlightEnds = () => {
    for (const attribute of ["data-token-source", "data-token-target"]) {
        const end = document.createElement("div");
        end.setAttribute(attribute, "");
        end.getBoundingClientRect = () => ({ left: 10, top: 10, right: 30, bottom: 30, width: 20, height: 20 }) as DOMRect;
        document.body.append(end);
    }
    const animate = jest.fn(() => ({ cancel: jest.fn() }));
    HTMLElement.prototype.animate = animate as unknown as typeof HTMLElement.prototype.animate;
    return animate;
};

const renderFlight = (pending: number, notBefore = 0) => {
    const onLanded = jest.fn();
    render(React.createElement(ThemeProvider, { theme: lightTheme }, React.createElement(TokenFlight, { pending, notBefore, onLanded })));
    return onLanded;
};

describe("TokenFlight", () => {
    beforeEach(() => {
        document.body.replaceChildren();
    });

    afterEach(() => {
        jest.useRealTimers();
        Reflect.deleteProperty(HTMLElement.prototype, "animate");
    });

    it("lands at once with reduced motion", () => {
        setReducedMotion(true);
        const animate = showFlightEnds();

        expect(renderFlight(1)).toHaveBeenCalledTimes(1);
        expect(animate).not.toHaveBeenCalled();
    });

    it("lands at once when there is no visible target", () => {
        setReducedMotion(false);
        const animate = showFlightEnds();
        document.querySelector("[data-token-target]")!.remove();

        expect(renderFlight(1)).toHaveBeenCalledTimes(1);
        expect(animate).not.toHaveBeenCalled();
    });

    it("does nothing with nothing pending", () => {
        setReducedMotion(false);
        expect(renderFlight(0)).not.toHaveBeenCalled();
    });

    it("waits until notBefore", () => {
        jest.useFakeTimers({ now: 10_000 });
        setReducedMotion(true);
        const onLanded = renderFlight(1, 10_800);
        expect(onLanded).not.toHaveBeenCalled();

        act(() => {
            jest.advanceTimersByTime(800);
        });
        expect(onLanded).toHaveBeenCalledTimes(1);
    });
});
