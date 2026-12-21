import type React from "react";
import { styled } from "@mui/material/styles";
import type { Piece as PieceType } from "../../common/types";
import { getTransformedShape } from "../../common/gameLogic";
import { getPieceColor } from "../utils/pieceColors";
import { woodNeighbours, woodPieceCell, type WoodNeighbours } from "../theme/wood";

interface PieceDragPreviewProps {
    piece: PieceType;
}

/**
 * Grid container for the drag preview.
 */
const PreviewGrid = styled("div")<{ columns: number; rows: number }>(
    ({ theme, columns, rows }) => ({
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, ${theme.game.cellSizePx})`,
        gridTemplateRows: `repeat(${rows}, ${theme.game.cellSizePx})`,
        gap: 0,
        backgroundColor: "transparent",
        filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.3)) drop-shadow(0 2px 4px rgba(0,0,0,0.2))",
        opacity: 0.9,
        pointerEvents: "none"
    })
);

/**
 * Individual cell in the drag preview.
 */
const PreviewCell = styled("div", {
    shouldForwardProp: (prop) => !["x", "y", "neighbours", "verticalGrain"].includes(prop as string)
})<{ isFilled: boolean; pieceId: number; x: number; y: number; neighbours: WoodNeighbours; verticalGrain: boolean }>(
    ({ theme, isFilled, pieceId, x, y, neighbours, verticalGrain }) => ({
        width: theme.game.cellSizePx,
        height: theme.game.cellSizePx,
        border: "none",
        margin: 0,
        padding: 0,
        boxSizing: "border-box",
        visibility: isFilled ? "visible" : "hidden",
        ...(isFilled
            ? woodPieceCell(getPieceColor(pieceId), pieceId, x, y, theme.game.cellSizePx, neighbours, verticalGrain)
            : { backgroundColor: "transparent", backgroundImage: "none", boxShadow: "none" })
    })
);

/**
 * Drag preview component rendered inside DragOverlay.
 * Shows the transformed piece shape following the cursor/finger.
 */
export const PieceDragPreview: React.FC<PieceDragPreviewProps> = ({ piece }) => {
    // Get the transformed shape for rendering
    const transformedShape = getTransformedShape(piece);
    const rows = transformedShape.length;
    const columns = transformedShape[0]?.length ?? 0;

    return (
        <PreviewGrid columns={columns} rows={rows}>
            {transformedShape.map((row, y) =>
                row.map((cell, x) => (
                    <PreviewCell
                        key={`${x}-${y}`}
                        isFilled={cell}
                        pieceId={piece.id}
                        x={x}
                        y={y}
                        neighbours={woodNeighbours((dx, dy) => !!transformedShape[y + dy]?.[x + dx])}
                        verticalGrain={piece.rotation % 180 !== 0}
                    />
                ))
            )}
        </PreviewGrid>
    );
};
