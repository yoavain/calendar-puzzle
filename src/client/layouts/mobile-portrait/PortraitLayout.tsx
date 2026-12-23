import type React from "react";
import { useCallback } from "react";

import { difficultyOf, MAX_DIFFICULTY } from "../../../common/difficulty/index";
import { MobileBoard } from "../../components/MobileBoard";
import { LazyStatsModal, LazyIssueModal, LazyHelpModal, LazyTokenConfirmDialog } from "../../components/lazyDialogs";
import { SolvedTodayNotice } from "../../components/SolvedTodayNotice";
import { LazyYearCompleteDialog } from "../../components/LazyYearCompleteDialog";
import { TokenFlight } from "../../components/TokenFlight";
import { HintErrorToast } from "../../components/HintErrorToast";
import { HardIntroDialog } from "../../components/HardIntroDialog";
import { TokenIntroDialog } from "../../components/TokenIntroDialog";
import { PlacementProgressBar } from "../../components/PlacementProgressBar";
import { GoalHint } from "../../components/GoalHint";
import { ModeSwitchRow } from "../../modes/ModeSwitch";

import { useGameController } from "../common/useGameController";
import { useDndAdapters } from "../common/useDndAdapters";
import { useBoardScale } from "../common/useBoardScale";
import { MobileToolbar } from "../common/MobileToolbar";
import { PieceCarousel } from "../common/PieceCarousel";
import { DndProvider } from "../common/DndProvider";
import { DebugPanel } from "../../components/DebugPanel";
import { BoardScaleWrapper } from "../common/boardScale";
import {
    PortraitContainer,
    ContentArea,
    BoardArea,
    ProgressArea,
    getAvailableBoardHeight
} from "./PortraitLayout.styled";

/**
 * Mobile portrait layout component.
 * 
 * Structure:
 * - MobileToolbar at top (hamburger menu)
 * - PlacementProgressBar below toolbar
 * - Board centered in middle (with @dnd-kit drop support)
 * - PieceCarousel at bottom (with @dnd-kit drag support)
 * 
 * Uses DndProvider for touch-compatible drag-and-drop.
 */
export const PortraitLayout: React.FC = () => {
    const game = useGameController();
    const { handleDndPieceDrop, handleDndPieceRemove, handleDndDragStart, handleDndDragEnd } = useDndAdapters(game);
    const getWidth = useCallback((w: number) => w - 16, []); // Subtract padding
    const getHeight = useCallback((h: number) => getAvailableBoardHeight(h), []);
    const boardScale = useBoardScale(getWidth, getHeight);

    // Get unplaced pieces for the carousel
    const unplacedPieces = game.gameState.pieces.filter(piece => !piece.position);

    return (
        <DndProvider
            pieces={game.gameState.pieces}
            onPieceDrop={handleDndPieceDrop}
            onPieceRemove={handleDndPieceRemove}
            onDragStart={handleDndDragStart}
            onDragEnd={handleDndDragEnd}
            boardScale={boardScale}
            boardSize={game.modeDefinition}
        >
            <PortraitContainer>
                {/* Mobile Toolbar with Hamburger Menu */}
                <MobileToolbar game={game} />
                <ModeSwitchRow currentDate={game.gameState.currentDate} />

                {/* Content Area - Progress + Board */}
                <ContentArea>
                    <GoalHint placedCount={game.placementOrder.length} sentence={game.goalSentence} sx={{ pt: 0.5 }} />

                    {/* Progress Bar */}
                    <ProgressArea>
                        <PlacementProgressBar order={game.placementOrder} total={game.gameState.pieces.length} />
                    </ProgressArea>

                    {/* Board Area */}
                    <BoardArea>
                        <BoardScaleWrapper scale={boardScale}>
                            <MobileBoard
                                board={game.gameState.board}
                                pieces={game.gameState.pieces}
                                onCellClick={game.handleCellClick}
                                invalidDropCells={game.invalidDropCells}
                                solutionRevealed={game.gameState.solutionRevealed}
                                isSolved={game.gameState.isSolved}
                                hasBrassInlay={difficultyOf(game.gameState.currentDate) === MAX_DIFFICULTY}
                                scale={boardScale}
                            />
                        </BoardScaleWrapper>
                    </BoardArea>
                </ContentArea>

                {/* Piece Carousel at Bottom */}
                <PieceCarousel
                    pieces={unplacedPieces}
                    allPieces={game.gameState.pieces}
                    selectedPieceId={game.gameState.selectedPieceId}
                    onPieceSelect={game.handlePieceSelect}
                    onRotatePiece={game.handleRotatePiece}
                    onRotateCCWPiece={game.handleRotateCCWPiece}
                    onFlipHPiece={game.handleFlipHPiece}
                    onFlipVPiece={game.handleFlipVPiece}
                    boardScale={boardScale}
                />

                {/* Modals */}
                <LazyStatsModal
                    open={game.modals.stats.isOpen}
                    onClose={game.modals.stats.close}
                    solveResult={game.modals.stats.solveResult}
                    onPlayNext={game.handlePlayNext}
                />
                <LazyIssueModal 
                    open={game.modals.issue.isOpen} 
                    onClose={game.modals.issue.close} 
                />
                <LazyHelpModal
                    open={game.modals.help.isOpen}
                    onClose={game.modals.help.close}
                />
                <LazyYearCompleteDialog
                    isOpen={game.modals.yearComplete.isOpen}
                    onPlayRandom={game.handlePlayRandomDate}
                    onClose={game.modals.yearComplete.close}
                />
                <TokenFlight
                    pending={game.pendingTokenFlights}
                    notBefore={game.tokenFlightNotBefore}
                    onLanded={game.landTokenFlight}
                />
                <HintErrorToast message={game.hintMessage} onClose={game.clearHintMessage} />
                {/* It shares the toast's place on screen, so it gives way to a hint error. */}
                <SolvedTodayNotice
                    open={game.modals.solvedNotice.isOpen && game.hintMessage === null}
                    nextDate={game.modals.solvedNotice.nextDate}
                    onPlay={game.handlePlayNext}
                    alsoPlay={game.offeredPuzzle}
                    onPlayAlso={game.handlePlayOtherMode}
                    onClose={game.modals.solvedNotice.close}
                />
                <HardIntroDialog
                    open={game.modals.hardIntro.isOpen}
                    onTry={game.handleTryOtherMode}
                    onClose={game.modals.hardIntro.close}
                />
                <TokenIntroDialog
                    open={game.modals.tokenIntro.isOpen}
                    tokenBalance={game.tokenBalance}
                    solvedCount={game.solvedCount}
                    isFirstView={game.modals.tokenIntro.isFirstView}
                    onClose={game.modals.tokenIntro.close}
                />
                <LazyTokenConfirmDialog
                    open={game.modals.tokenConfirm.isOpen}
                    tokenBalance={game.tokenBalance}
                    onConfirm={(dontAskAgain) => {
                        game.handleConfirmTokenHint(dontAskAgain).catch(() => {});
                    }}
                    onCancel={game.modals.tokenConfirm.close}
                />
                <DebugPanel />
            </PortraitContainer>
        </DndProvider>
    );
};
