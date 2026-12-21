import React, { useMemo } from "react";
import type { Board as BoardType } from "../../common/types";
import { RecessGroove, RecessLayer, RecessSquare } from "./BoardRecess.styled";

interface BoardRecessProps {
    board: BoardType;
}

/**
 * The sunken floor of the board, drawn behind the cells. Each playable cell gets a square that is a little
 * larger than the cell. The squares of neighbours join into one shape that follows the steps of the board.
 * The groove goes first, so that its edge shows round the recess.
 */
export const BoardRecess: React.FC<BoardRecessProps> = React.memo(({ board }) => {
    const playable = useMemo(() => board.flatMap((row, y) => row.flatMap((cell, x) => (cell.isPlayable ? [{ x, y }] : []))), [board]);

    return (
        <RecessLayer aria-hidden="true" data-testid="board-recess" rows={board.length}>
            {playable.map(({ x, y }) => <RecessGroove key={`g-${x}-${y}`} cellX={x} cellY={y} />)}
            {playable.map(({ x, y }) => <RecessSquare key={`r-${x}-${y}`} cellX={x} cellY={y} />)}
        </RecessLayer>
    );
});
BoardRecess.displayName = "BoardRecess";
