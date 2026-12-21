import type React from "react";
import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "@mui/material/styles";
import type { Board } from "../../common/types";
import { prefersReducedMotion } from "../utils/motion";
import { DateFlare, DateTile, RoomDim, Sheen } from "./BoardFinale.styled";

/** The frame of the board is 9 cells high, with the rows centred in it. See `BoardContainer`. */
const FRAME_ROWS = 9;

/** The light falls on the board: clear in its middle, dark away from it. */
const spotlight = (board: DOMRect): string => {
    const x = board.left + board.width / 2;
    const y = board.top + board.height / 2;
    return `radial-gradient(circle at ${x}px ${y}px, rgba(0,0,0,0) ${board.width * 0.62}px, rgba(8,4,0,0.72) ${board.width * 1.7}px)`;
};

/**
 * The finale of a solved puzzle, over the win sweep of the cells: the room dims, golden light crosses the
 * board, and the date jumps and glows. It plays once and leaves nothing to see. With reduced motion it is absent.
 */
export const BoardFinale: React.FC<{ board: Board }> = ({ board }) => {
    const theme = useTheme();
    const [quiet] = useState(prefersReducedMotion);
    const [light, setLight] = useState<string | null>(null);

    // The sheen covers the board, so its rect is the place of the board on the screen
    const measure = useCallback((node: HTMLDivElement | null) => {
        if (node) {
            setLight(spotlight(node.getBoundingClientRect()));
        }
    }, []);

    if (quiet) {
        return null;
    }

    const dates = board.flatMap((row, y) => row.flatMap((cell, x) => (cell.isHighlighted ? [{ x, y, content: cell.content }] : [])));
    const cellSize = theme.game.cellSizePx;

    return (
        <>
            <Sheen ref={measure} aria-hidden="true" data-testid="finale" />
            {/* Keyed by place in the list, so a change of date on a solved board does not replay the glow */}
            {dates.map(({ x, y, content }, index) => (
                <DateFlare
                    key={index}
                    aria-hidden="true"
                    style={{
                        left: `calc(${cellSize} * ${x + 1})`,
                        top: `calc(${cellSize} * ${(FRAME_ROWS - board.length) / 2 + y})`
                    }}
                >
                    <DateTile>{content}</DateTile>
                </DateFlare>
            ))}
            {light !== null && createPortal(<RoomDim aria-hidden="true" style={{ background: light }} />, document.body)}
        </>
    );
};
