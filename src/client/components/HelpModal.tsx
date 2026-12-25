import React, { useEffect, useMemo, useState } from "react";
import DialogTitle from "@mui/material/DialogTitle";
import { BaseDialog } from "./BaseDialog";
import { HINT_TOKEN_COPY } from "../copy/hintTokenCopy";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Board as BoardComponent } from "./Board";
import { initializePuzzleBoard } from "../../common/initialize";
import { MODES } from "../../common/modes/index";
import type { PieceId } from "../../common/pieceData";
import { getPieceShape } from "../../common/pieceData";
import { getPieceColor } from "../utils/pieceColors";
import { woodNeighbours, woodPieceCell } from "../theme/wood";
import { DIFFICULTY_COPY } from "../copy/difficultyCopy";
import { EASY_HELP_COPY } from "../copy/easyCopy";
import { HARD_HELP_COPY } from "../copy/hardIntroCopy";
import { CLIENT_MODES } from "../modes/clientModes";
import { useMode } from "../modes/ModeContext";
import { FRAME_ROWS } from "./Board.styled";
import { AnimatedPieceWrapper, ScaledBoardWrapper, ShortcutGrid, ShortcutKey } from "./HelpModal.styled";

const SHORTCUTS: ReadonlyArray<{ keys: string; action: string }> = [
    { keys: "R", action: "Rotate the selected piece" },
    { keys: "Shift+R", action: "Rotate the other way" },
    { keys: "F", action: "Flip the selected piece" },
    { keys: "Shift+F", action: "Flip the other way" },
    { keys: "Ctrl+Z", action: "Undo" },
    { keys: "Ctrl+Y", action: "Redo" },
    { keys: "Arrows", action: "Move around the board" },
    { keys: "Enter", action: "Place the selected piece" },
    { keys: "Esc", action: "Clear the selection" }
];

/** The modes besides Normal. Both show in every mode, so a player learns about the others. */
const MODE_HELP = [{ id: "easy", ...EASY_HELP_COPY }, { id: "hard", ...HARD_HELP_COPY }];

// Simple piece component for the animation that doesn't use complex CSS transforms
const SimplePiece: React.FC<{ pieceId: PieceId }> = ({ pieceId }) => {
    const shape = getPieceShape(pieceId);
    const color = getPieceColor(pieceId);
    
    return (
        <Box sx={{ 
            display: "grid", 
            gridTemplateColumns: `repeat(${shape[0].length}, 50px)`,
            gridTemplateRows: `repeat(${shape.length}, 50px)`,
            gap: 0,
            filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.2))"
        }}>
            {shape.map((row, y) => 
                row.map((filled, x) => (
                    <Box 
                        key={`${x}-${y}`} 
                        sx={{ 
                            width: 50, 
                            height: 50, 
                            visibility: filled ? "visible" : "hidden",
                            ...(filled
                                ? woodPieceCell(color, pieceId, x, y, "50px", woodNeighbours((dx, dy) => !!shape[y + dy]?.[x + dx]))
                                : { backgroundColor: "transparent" })
                        }} 
                    />
                ))
            )}
        </Box>
    );
};

// January 1st board. Module scope keeps the identity stable across renders, so the
// useMemo below needs no dependency on it.
const BOARD_DATE = { month: 0, day: 1 };

interface HelpModalProps {
    open: boolean;
    onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose }) => {
    const { mode } = useMode();
    const { pieceIds, cells } = MODES[mode];
    const board = useMemo(() => initializePuzzleBoard(CLIENT_MODES[mode].puzzleOnDate(BOARD_DATE, new Date())), [mode]);
    
    // Pick a random piece ID when the modal opens
    const [randomPieceId, setRandomPieceId] = useState<PieceId>(pieceIds[0]);

    useEffect(() => {
        if (open) {
            const randomIndex = Math.floor(Math.random() * pieceIds.length);
            setRandomPieceId(pieceIds[randomIndex]);
        }
    }, [open, pieceIds]);

    // The piece lands on the cell of day 4. The first row of the board is below the top margin of the frame.
    const target = cells.find(cell => cell.kind === "day" && cell.value === 4)!;
    const targetX = target.x;
    const targetY = (FRAME_ROWS - board.length) / 2 + target.y;

    // Calculate the offset to the first filled cell of the piece
    const pieceOffset = useMemo(() => {
        const shape = getPieceShape(randomPieceId);
        let firstFilledX = -1;
        let firstFilledY = -1;
        
        outer: for (let y = 0; y < shape.length; y++) {
            for (let x = 0; x < shape[y].length; x++) {
                if (shape[y][x]) {
                    firstFilledX = x;
                    firstFilledY = y;
                    break outer;
                }
            }
        }
        
        return {
            x: firstFilledX * 50,
            y: firstFilledY * 50
        };
    }, [randomPieceId]);

    // Touch devices have no keyboard to use these with.
    const hasKeyboard = useMediaQuery("(hover: hover) and (pointer: fine)");

    return (
        <BaseDialog
            open={open}
            onClose={onClose}
            aria-describedby="help-goal"
        >
            <DialogTitle sx={{ typography: "h5", fontWeight: "bold" }}>How to play</DialogTitle>
            <DialogContent sx={{ pb: 3 }}>
                <Stack spacing={3} sx={{ mt: 1 }}>
                    <Typography id="help-goal" variant="h6" component="p" sx={{ lineHeight: 1.4 }}>
                        {CLIENT_MODES[mode].goalSentence}
                    </Typography>
                    <Typography
                        variant="subtitle1"
                        color="text.secondary"
                        component="ul"
                        sx={{ m: 0, pl: 2.5, "& li + li": { mt: 1 } }}
                    >
                        <li>Drag and drop pieces onto the board.</li>
                        <li>Rotate and flip pieces using the controls.</li>
                        <li>Every day has at least one solution!</li>
                        <li>{DIFFICULTY_COPY.help}</li>
                        <li>{HINT_TOKEN_COPY.help}</li>
                    </Typography>
                    {MODE_HELP.map(({ id, title, bullets }) => (
                        <Box key={id} data-testid={`help-${id}-mode`}>
                            <Typography variant="subtitle2" component="h3">{title}</Typography>
                            <Typography
                                variant="body2"
                                color="text.secondary"
                                component="ul"
                                sx={{ m: 0, mt: 0.5, pl: 2.5, "& li + li": { mt: 0.75 } }}
                            >
                                {bullets.map(bullet => <li key={bullet}>{bullet}</li>)}
                            </Typography>
                        </Box>
                    ))}
                    {hasKeyboard && (
                        <Box>
                            <Typography variant="subtitle2" component="h3">Keyboard shortcuts</Typography>
                            <ShortcutGrid>
                                {SHORTCUTS.map(({ keys, action }) => (
                                    <React.Fragment key={keys}>
                                        <ShortcutKey>{keys}</ShortcutKey>
                                        <span>{action}</span>
                                    </React.Fragment>
                                ))}
                            </ShortcutGrid>
                        </Box>
                    )}

                    <ScaledBoardWrapper>
                        <Box className="scaling-container">
                            <BoardComponent
                                board={board}
                                pieces={[]}
                                onCellClick={() => {}}
                                onPieceDrop={() => {}}
                                draggedPieceId={null}
                                onDragStart={() => {}}
                                onDragEnd={() => {}}
                            />
                            {open && (
                                <AnimatedPieceWrapper sx={{ 
                                    // targetX * 50 + 50 (padding) + 4 (border) - pieceOffset.x
                                    left: (targetX * 50) + 54 - pieceOffset.x, 
                                    // targetY * 50 + 4 (border) - pieceOffset.y
                                    top: (targetY * 50) + 4 - pieceOffset.y
                                }}>
                                    <SimplePiece pieceId={randomPieceId} />
                                </AnimatedPieceWrapper>
                            )}
                        </Box>
                    </ScaledBoardWrapper>
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="inherit" variant="outlined">
                    Got it
                </Button>
            </DialogActions>
        </BaseDialog>
    );
};
