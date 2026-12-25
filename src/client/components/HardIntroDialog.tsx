import type React from "react";
import Button from "@mui/material/Button";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { MODES } from "../../common/modes";
import type { ModeCell } from "../../common/modes/types";
import { HARD_INTRO_COPY } from "../copy/hardIntroCopy";
import { MODE_LIST } from "../modes/clientModes";
import { BaseDialog } from "./BaseDialog";
import {
    BoardCellBox, BoardFigure, BoardGrid, BoardsRow, Caption, CaptionFading, CaptionStack, IntroLayout, SwitchHint
} from "./HardIntroDialog.styled";

const { normal, hard } = MODES;

// The puzzle of the picture: Sat Dec 5. Its three open cells are the ones that stand out.
const PICTURE = { month: 11, day: 5, weekday: 6 } as const;

const isOpenCell = (cell: ModeCell): boolean => PICTURE[cell.kind] === cell.value;

/** A cell that the normal board has as well. The other cells of the hard board are the weekdays. */
const isNormalCell = (cell: ModeCell): boolean =>
    normal.cells.some(other => other.x === cell.x && other.y === cell.y && other.kind === cell.kind && other.value === cell.value);

/** The board as a picture. `animated` brings in the cells that only the hard board has. */
const MiniBoard: React.FC<{ variant: "normal" | "hard"; animated?: boolean; label: string }> = ({ variant, animated = false, label }) => {
    const mode = variant === "normal" ? normal : hard;
    return (
        <BoardGrid columns={mode.width} rows={mode.height} role="img" aria-label={label}>
            {mode.cells.map(cell => {
                const isNew = !isNormalCell(cell);
                return (
                    <BoardCellBox
                        key={`${cell.x}-${cell.y}`}
                        isOpen={isOpenCell(cell)}
                        isAnimated={animated && isNew}
                        style={{ gridColumn: cell.x + 1, gridRow: cell.y + 1 }}
                    >
                        {cell.label}
                    </BoardCellBox>
                );
            })}
        </BoardGrid>
    );
};

interface HardIntroDialogProps {
    open: boolean;
    /** Switches to the hard mode and closes. */
    onTry: () => void;
    /** Any other way to close it. */
    onClose: () => void;
}

/**
 * Tells a player once that the hard mode exists. A small board grows from the normal to the hard board
 * and the number of pieces goes up. With reduced motion, the two boards stand side by side instead.
 */
export const HardIntroDialog: React.FC<HardIntroDialogProps> = ({ open, onTry, onClose }) => {
    const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

    return (
        <BaseDialog open={open} onClose={onClose} aria-labelledby="hard-intro-title" aria-describedby="hard-intro-description">
            <DialogTitle id="hard-intro-title">{HARD_INTRO_COPY.title}</DialogTitle>
            <DialogContent>
                <IntroLayout>
                    <Typography id="hard-intro-description" variant="body1" sx={{ gridArea: "intro" }}>{HARD_INTRO_COPY.intro}</Typography>
                    {prefersReducedMotion
                        ? (
                            <BoardsRow data-testid="hard-intro-boards" sx={{ gridArea: "boards" }}>
                                <BoardFigure>
                                    <MiniBoard variant="normal" label="The normal board" />
                                    <Caption>{HARD_INTRO_COPY.normalCaption}</Caption>
                                </BoardFigure>
                                <BoardFigure>
                                    <MiniBoard variant="hard" label="The hard board" />
                                    <Caption>{HARD_INTRO_COPY.hardCaption}</Caption>
                                </BoardFigure>
                            </BoardsRow>
                        )
                        : (
                            <BoardsRow data-testid="hard-intro-boards" sx={{ gridArea: "boards" }}>
                                <BoardFigure>
                                    <MiniBoard variant="hard" animated label="The normal board grows into the hard board" />
                                    <CaptionStack aria-hidden="true">
                                        <CaptionFading direction="out">{HARD_INTRO_COPY.normalCaption}</CaptionFading>
                                        <CaptionFading direction="in">{HARD_INTRO_COPY.hardCaption}</CaptionFading>
                                    </CaptionStack>
                                </BoardFigure>
                            </BoardsRow>
                        )}
                    <Typography component="ul" variant="body2" color="text.secondary" sx={{ gridArea: "points", m: 0, pl: 2.5, "& li + li": { mt: 0.75 } }}>
                        {HARD_INTRO_COPY.points.map(point => <li key={point}>{point}</li>)}
                    </Typography>
                    <Typography variant="body2" sx={{ gridArea: "switch" }}>
                        {HARD_INTRO_COPY.switchLine}
                        {" "}
                        <SwitchHint aria-hidden="true">
                            {MODE_LIST.map(({ id, label: name }) => <span key={id} data-chosen={id === "hard"}>{name}</span>)}
                        </SwitchHint>
                    </Typography>
                </IntroLayout>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="inherit" variant="outlined">{HARD_INTRO_COPY.notNow}</Button>
                <Button onClick={onTry} variant="contained" autoFocus>{HARD_INTRO_COPY.tryHard}</Button>
            </DialogActions>
        </BaseDialog>
    );
};
