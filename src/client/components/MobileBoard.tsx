import type React from "react";
import { useCallback, useRef, useEffect } from "react";
import { useDroppable } from "@dnd-kit/core";
import type { Board as BoardType, Piece as PieceType, Position } from "../../common/types";
import { getTransformedShape } from "../../common/gameLogic";
import { useBoardAnimations } from "../hooks/useBoardAnimations";
import { cellWoodProps, usePieceGrid, useRevealDelay } from "../hooks/useBoardPieces";
import { lockCells } from "../utils/lockCells";
import { LockMark } from "./LockMark";
import { BoardContainer, BoardRow, BoardCell, StyledCellText, winSweepDelay } from "./Board.styled";
import { BoardRecess } from "./BoardRecess";
import { BoardFinale } from "./BoardFinale";
import { useDragState } from "../layouts/common/DndProvider";
import { DraggableBoardCell } from "./DraggableBoardCell";

interface MobileBoardProps {
    board: BoardType;
    pieces: PieceType[];
    onCellClick: (position: Position) => void;
    invalidDropCells: Array<{ x: number; y: number }>;
    solutionRevealed: boolean;
    isSolved: boolean;
    /** Scale factor applied to the board (needed for accurate drop position calculation) */
    scale: number;
    /** Shows the brass inlay that marks a puzzle of the highest difficulty level. */
    hasBrassInlay?: boolean;
}

/**
 * Mobile-optimized board component that uses @dnd-kit for drop handling.
 * Uses a single droppable for the entire board to avoid issues with CSS transform scaling.
 */
export const MobileBoard: React.FC<MobileBoardProps> = ({
    board,
    pieces,
    onCellClick,
    invalidDropCells,
    solutionRevealed,
    isSolved,
    scale,
    hasBrassInlay = false
}) => {
    const boardRef = useRef<HTMLDivElement>(null);
    const { draggedPiece, hoverPosition, registerBoardElement } = useDragState();
    const { landingPieceId, celebrating, finale } = useBoardAnimations(pieces, isSolved);
    const pieceGrid = usePieceGrid(board, pieces);
    const locks = lockCells(pieces, solutionRevealed);
    // The cells of this board fade in together. A board that arrives by the flip between modes shows them at once.
    const revealDelay = useRevealDelay(0);

    // Make the entire board a single droppable target
    const { setNodeRef } = useDroppable({
        id: "board",
        data: {
            type: "board",
            boardRef,
            scale
        },
        disabled: isSolved
    });

    // Combine refs and register board element for drag position calculations
    const setRefs = useCallback((node: HTMLDivElement | null) => {
        boardRef.current = node;
        setNodeRef(node);
        registerBoardElement(node);
    }, [setNodeRef, registerBoardElement]);

    // Register board element on mount
    useEffect(() => {
        registerBoardElement(boardRef.current);
        return () => registerBoardElement(null);
    }, [registerBoardElement]);

    // Check if a cell is part of the hover preview
    const isHoverPreviewCell = useCallback((x: number, y: number): boolean => {
        if (!draggedPiece || !hoverPosition) {
            return false;
        }
        
        const shape = getTransformedShape(draggedPiece);
        const relX = x - hoverPosition.x;
        const relY = y - hoverPosition.y;
        
        return (
            relY >= 0 &&
            relY < shape.length &&
            relX >= 0 &&
            relX < shape[0].length &&
            shape[relY][relX]
        );
    }, [draggedPiece, hoverPosition]);

    // Check if a cell is showing invalid drop feedback
    const isInvalidDropCell = useCallback((x: number, y: number) => {
        return invalidDropCells.some(cell => cell.x === x && cell.y === y);
    }, [invalidDropCells]);

    // Get piece at position
    const getPieceAtPosition = useCallback((x: number, y: number): PieceType | undefined => pieceGrid[y]?.[x], [pieceGrid]);

    // Render a cell, optionally wrapped in DraggableBoardCell if it contains a piece
    const renderCell = (cell: typeof board[0][0], x: number, y: number) => {
        const piece = getPieceAtPosition(x, y);
        const isPieceCell = !!piece;
        const isInvalidDrop = isInvalidDropCell(x, y);
        const isPlayable = cell.isPlayable;
        const isHidden = !cell.content && !isPlayable && !isPieceCell;
        const isHoverPreview = isHoverPreviewCell(x, y);

        const cellElement = (
            <BoardCell
                data-cell-x={x}
                data-cell-y={y}
                data-piece-id={piece?.id}
                style={{ "--win-delay": winSweepDelay(x, y), "--reveal-delay": revealDelay(x, y) } as React.CSSProperties}
                {...cellWoodProps(pieceGrid, piece, x, y)}
                isPlayable={isPlayable}
                isPieceCell={isPieceCell}
                isHidden={isHidden}
                isStyled={!isPieceCell}
                isLocked={piece?.isLocked}
                isInvalidDrop={isInvalidDrop}
                pieceId={piece?.id}
                solutionRevealed={solutionRevealed}
                isSolved={isSolved}
                isHighlighted={cell.isHighlighted}
                isLanding={isPieceCell && piece.id === landingPieceId}
                isCelebrating={celebrating}
                isDragOver={isHoverPreview && !isPieceCell}
                data-drag-over={(isHoverPreview && !isPieceCell) || undefined}
                onClick={() => {
                    if (!isSolved) {
                        onCellClick({ x, y });
                    }
                }}
            >
                {!isPieceCell && cell.content && (
                    <StyledCellText>{cell.content}</StyledCellText>
                )}
                {locks.has(`${x},${y}`) && <LockMark />}
            </BoardCell>
        );

        // Wrap piece cells in DraggableBoardCell (anchor = this cell in piece coords)
        const key = `${x}-${y}`;
        if (piece && piece.position && !piece.isLocked && !isSolved) {
            const anchorInPiece = {
                x: x - piece.position.x,
                y: y - piece.position.y
            };
            return (
                <DraggableBoardCell key={key} piece={piece} isDraggable anchorInPiece={anchorInPiece}>
                    {cellElement}
                </DraggableBoardCell>
            );
        }

        return (
            <div key={key} style={{ display: "contents" }}>
                {cellElement}
            </div>
        );
    };

    return (
        <BoardContainer rows={board.length} hasBrassInlay={hasBrassInlay} ref={setRefs} data-droppable-board="true" data-testid="board" data-token-source="true">
            <BoardRecess board={board} />
            {finale && !solutionRevealed && <BoardFinale board={board} />}
            {board.map((row, y) => (
                <BoardRow key={y}>
                    {row.map((cell, x) => renderCell(cell, x, y))}
                </BoardRow>
            ))}
        </BoardContainer>
    );
};
