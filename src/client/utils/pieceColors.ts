/**
 * UI color definitions for puzzle pieces.
 *
 * This module contains visual/presentation data (colors) separate from
 * the game logic. Colors belong in the client layer, not in common.
 */

import { lighten } from "@mui/material/styles";
import type { PieceId } from "../../common/pieceData";

/**
 * Color mapping for all puzzle pieces.
 * Each piece has a unique color for visual distinction.
 */
export const PIECE_COLORS: Record<PieceId, string> = {
    1: "#E07A5F", // Coral
    2: "#3D9970", // Teal
    3: "#6B4423", // Chocolate
    4: "#8B5CF6", // Violet
    5: "#DB5B80", // Rose
    6: "#E8AA14", // Marigold
    7: "#8DA547", // Olive
    8: "#4169E1", // Royal blue
    // Hard mode only
    9: "#B3202E", // Crimson
    10: "#56B4E9", // Sky blue
    11: "#8E2C8A", // Plum
    12: "#8FD9B6" // Mint
};

/**
 * Get the color for a piece by ID.
 *
 * @param id - Piece ID (1-12)
 * @returns The hex color string
 */
export const getPieceColor = (id: number): string =>
    PIECE_COLORS[id as PieceId];

/**
 * Colour for a month's row in the year mosaic, banded through the piece
 * palette. Lifted slightly so the darker pieces still read against the dark
 * background the mosaic is always drawn on.
 *
 * @param monthIndex - Month index (0-11)
 */
export const getMosaicColor = (monthIndex: number): string =>
    lighten(PIECE_COLORS[((monthIndex % 8) + 1) as PieceId], 0.12);

/**
 * Subtle diagonal gradient applied to filled piece cells to give a slight
 * bevel/depth effect (lighter top-left, darker bottom-right).
 * Used consistently across all piece rendering contexts.
 */
export const PIECE_CELL_GRADIENT =
    "linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 50%, rgba(0,0,0,0.1) 100%)";
