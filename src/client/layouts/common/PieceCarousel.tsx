import type React from "react";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import type { EmblaCarouselType } from "embla-carousel";
import { useTheme, type Theme } from "@mui/material/styles";
import { debugLogger } from "../../utils/debugLogger";
import IconButton from "@mui/material/IconButton";
import RotateRightIcon from "@mui/icons-material/RotateRight";
import RotateLeftIcon from "@mui/icons-material/RotateLeft";
import FlipIcon from "@mui/icons-material/Flip";

import { DraggablePiece } from "../../components/DraggablePiece";
import { PieceThumbnail } from "../../components/PieceThumbnail";
import type { Piece as PieceType } from "../../../common/types";
import type { PieceId } from "../../../common/pieceData";
import {
    CarouselContainer,
    CarouselViewport,
    CarouselTrack,
    CarouselSlide,
    PieceWrapper,
    ControlsWrapper,
    IndicatorContainer,
    type SlideState
} from "./PieceCarousel.styled";

/** Minimum number of slides embla-carousel needs for loop mode to work properly. */
const MIN_SLIDES_FOR_LOOP = 3;

/** Shared sx for the four piece-control IconButtons (rotate CW/CCW, flip H/V). */
const controlButtonSx = {
    // Dark buttons on the felt, the same in both themes
    bgcolor: "rgba(20,14,10,0.6)",
    color: (theme: Theme) => theme.game.wood.tileText,
    borderRadius: "50%",
    "&:hover": { bgcolor: "rgba(20,14,10,0.8)" }
} as const;

/**
 * Embla `watchDrag` callback: yields touch gestures on the active carousel slide's
 * piece to dnd-kit, while still letting Embla handle swipes on adjacent slides and
 * the carousel background.
 *
 * **Why this exists:**
 * When the piece pile transitions from 1 → 2+ items (crossing the `singlePiece`
 * boundary), Embla reinitialises with `loop: true` and `watchDrag: true`. After
 * that reInit, Embla's non-passive `touchmove` listener fires and calls
 * `evt.preventDefault()` on the first move, preventing dnd-kit's TouchSensor from
 * completing the gesture (dragStart fires but 0 move events → cancel).
 *
 * By returning `false` for touches on the active piece, we stop Embla from adding
 * its non-passive `touchmove` handler for that touch sequence, letting dnd-kit
 * drive the drag unobstructed.
 *
 * **Why we use emblaApi directly (not aria-selected):**
 * After every flip/rotate, React creates a new `pieces` array → new `slides` memo →
 * new `onSelect` closure → the subscription effect re-subscribes. During this cycle
 * there is a narrow window where `aria-selected` in the DOM can diverge from Embla's
 * internal scroll state, causing this callback to return the wrong value and letting
 * Embla intercept a drag that should go to dnd-kit. Querying emblaApi directly is
 * authoritative and immune to React render timing.
 *
 * **Stability:** defined at module scope so its `toString()` never changes between
 * renders. Embla's `areOptionsEqual` uses `${fn} === ${fn}` (string comparison) to
 * decide whether to reInit — a stable function reference prevents spurious reinits.
 */
function watchDragYieldToActivePiece(emblaApi: EmblaCarouselType, evt: MouseEvent | TouchEvent): boolean {
    const target = evt.target as Element | null;
    if (!target) {
        return true;
    }
    // Find the dnd-kit draggable wrapper (DraggablePiece renders <div data-piece-id=...>)
    const pieceEl = target.closest("[data-piece-id]");
    if (!pieceEl) {
        // Touch on carousel background or control buttons — let Embla handle
        return true;
    }
    // Touch is on a piece. Use Embla's own state to identify the active slide —
    // more reliable than the aria-selected DOM attribute which React may not yet
    // have committed when this callback fires.
    const activeSlideIndex = emblaApi.selectedScrollSnap();
    const activeSlide = emblaApi.slideNodes()[activeSlideIndex];
    // Yield to dnd-kit for the active slide; let Embla handle adjacent slides.
    return !activeSlide?.contains(pieceEl);
}

interface PieceCarouselProps {
    /** Array of pieces to display (unplaced pieces only) */
    pieces: PieceType[];
    /** All eight pieces, placed or not. The thumbnail strip draws each one in its current orientation. */
    allPieces: PieceType[];
    /** Currently selected piece ID */
    selectedPieceId: PieceId | null;
    /** Handler when a piece is selected */
    onPieceSelect: (pieceId: PieceId) => void;
    /** Handler for rotating a piece clockwise */
    onRotatePiece: (pieceId: PieceId) => void;
    /** Handler for rotating a piece counter-clockwise */
    onRotateCCWPiece: (pieceId: PieceId) => void;
    /** Handler for flipping a piece horizontally */
    onFlipHPiece: (pieceId: PieceId) => void;
    /** Handler for flipping a piece vertically */
    onFlipVPiece: (pieceId: PieceId) => void;
    /** Scroll axis: horizontal (default) or vertical */
    axis?: "x" | "y";
    /** When provided, pieces are rendered at this scale to match the board (carousel = drag = board size). */
    boardScale?: number;
}

interface SlideEntry {
    piece: PieceType;
    /** Index into the original pieces array */
    realIndex: number;
}

/**
 * Determine slide state based on position relative to active slide.
 * Uses the `inView` set (from embla's slidesInView()) to gate visibility,
 * preventing the "fly across" glitch during loop repositioning.
 */
function getSlideState(index: number, activeIndex: number, inView: ReadonlySet<number>): SlideState {
    if (index === activeIndex) {
        return "active";
    }

    // If embla says the slide is not physically in the viewport, hide it
    if (!inView.has(index)) {
        return "hidden";
    }

    return "adjacent";
}

/**
 * Build the slides array, duplicating the full piece list when there are too few
 * for embla-carousel's loop mode to work.
 * Always duplicates whole copies so the rotation order stays consistent
 * (e.g. [A,B] → [A,B,A,B], never [A,B,A]).
 */
function buildSlides(pieces: PieceType[]): SlideEntry[] {
    if (pieces.length === 0) {
        return [];
    }
    const onePass = pieces.map((piece, i): SlideEntry => ({ piece, realIndex: i }));
    if (pieces.length >= MIN_SLIDES_FOR_LOOP) {
        return onePass;
    }
    // Repeat full copies until we reach the minimum
    const copies = Math.ceil(MIN_SLIDES_FOR_LOOP / pieces.length);
    const slides: SlideEntry[] = [];
    for (let c = 0; c < copies; c++) {
        slides.push(...onePass);
    }
    return slides;
}

/**
 * Carousel for displaying and selecting pieces (horizontal or vertical).
 * Uses embla-carousel for smooth, cyclic navigation.
 *
 * Features:
 * - Infinite loop scrolling
 * - Touch/swipe support (tap to select, tap on board to place)
 * - Shows current piece centered with controls
 * - Adjacent pieces are partially visible and dimmed, without their controls
 * - Non-adjacent slides hidden to prevent loop animation glitches
 * - A strip of piece thumbnails shows all eight pieces; placed ones are dimmed
 */
export const PieceCarousel: React.FC<PieceCarouselProps> = ({
    pieces,
    allPieces,
    selectedPieceId,
    onPieceSelect,
    onRotatePiece,
    onRotateCCWPiece,
    onFlipHPiece,
    onFlipVPiece,
    axis = "x",
    boardScale
}) => {
    const theme = useTheme();
    const pieceCellSizePx =
        boardScale != null
            ? `${theme.game.cellSize * boardScale}px`
            : undefined;

    // Build slides array (may contain duplicates for small piece counts)
    const slides = useMemo(() => buildSlides(pieces), [pieces]);

    const singlePiece = pieces.length <= 1;
    const [emblaRef, emblaApi] = useEmblaCarousel({
        axis: axis === "y" ? "y" : "x",
        loop: !singlePiece,
        align: "center",
        containScroll: false,
        dragFree: false,
        skipSnaps: false,
        watchDrag: singlePiece ? false : watchDragYieldToActivePiece
    });

    const [activeIndex, setActiveIndex] = useState(0);
    const [slidesInView, setSlidesInView] = useState<ReadonlySet<number>>(new Set());

    // The real piece index corresponding to the active slide
    const activeRealIndex = slides[activeIndex]?.realIndex ?? 0;

    // Track previous pieces count to detect reset
    const prevPiecesCountRef = useRef(pieces.length);
    // Track previous singlePiece state to detect the false→true→false boundary
    const prevSinglePieceRef = useRef(singlePiece);
    // Flag to prevent feedback loop when we're scrolling programmatically
    const isScrollingRef = useRef(false);
    // Flag to distinguish our explicit reInits from Embla's auto-reInits
    const isExplicitReInitRef = useRef(false);
    // Handles of the deferred callbacks below. Every one of them touches emblaApi
    // or component state, so an unmount between schedule and fire would run them
    // against a torn-down carousel. The unmount cleanup cancels whatever is left.
    const pendingTimeoutsRef = useRef<Set<number>>(new Set());

    // setTimeout that forgets its own handle once it fires. Identity is stable, so
    // callers can list it in a dependency array without re-subscribing.
    const scheduleTimeout = useCallback((callback: () => void, delayMs: number) => {
        const handle = window.setTimeout(() => {
            pendingTimeoutsRef.current.delete(handle);
            callback();
        }, delayMs);
        pendingTimeoutsRef.current.add(handle);
    }, []);

    useEffect(() => {
        // The ref object never changes identity, so this Set is the same one the
        // cleanup needs to drain.
        const pendingTimeouts = pendingTimeoutsRef.current;
        return () => {
            for (const handle of pendingTimeouts) {
                window.clearTimeout(handle);
            }
            pendingTimeouts.clear();
        };
    }, []);

    // Keep slidesInView in sync during scroll animations
    const updateSlidesInView = useCallback(() => {
        if (!emblaApi) {
            return;
        }
        setSlidesInView(new Set(emblaApi.slidesInView()));
    }, [emblaApi]);

    // Wrapper for explicit emblaApi.reInit() calls.
    //
    // WHY setTimeout: Embla's MutationObserver fires as a microtask, AFTER React's
    // synchronous effects phase. A synchronous reInit inside a useEffect would be
    // undone by the MutationObserver's reInit that fires milliseconds later.
    // Running via setTimeout (macrotask) ensures we fire AFTER all MutationObserver
    // callbacks have settled, making our reInit the final word on Embla's state.
    //
    // WHY scrollTo after reInit: after a reInit where loop-mode changes (e.g.
    // single-to-multi), Embla's selectedScrollSnap() may point to a duplicate slide
    // (e.g. index 2) while the VISUALLY centered slide is a different DOM node
    // (e.g. index 0, another copy of the same piece). watchDragYieldToActivePiece
    // uses slideNodes()[selectedScrollSnap()], so the mismatch causes it to return
    // the wrong value — Embla intercepts the touch instead of yielding to dnd-kit.
    // scrollTo(selectedScrollSnap(), true) physically re-centers the logical snap
    // slide, making the DOM node and selectedScrollSnap consistent again.
    const doExplicitReInit = useCallback((reason: string, prevCount: number, currentCount: number) => {
        scheduleTimeout(() => {
            if (!emblaApi) {
                return;
            }
            debugLogger.log("carousel:reInit", { prevCount, currentCount, reason });
            isExplicitReInitRef.current = true;
            emblaApi.reInit();
            emblaApi.scrollTo(emblaApi.selectedScrollSnap(), true);
            queueMicrotask(() => {
                isExplicitReInitRef.current = false;
            });
        }, 0);
    }, [emblaApi, scheduleTimeout]);

    // Update active index when carousel scrolls (user interaction)
    const onSelect = useCallback(() => {
        if (!emblaApi || isScrollingRef.current) {
            return;
        }
        const index = emblaApi.selectedScrollSnap();
        setActiveIndex(index);

        // Select the piece when it becomes active (only for user-initiated scrolls)
        const slide = slides[index];
        debugLogger.log("carousel:onSelect", { slideIndex: index, realPieceId: slide?.piece.id });
        if (slide && slide.piece.id !== selectedPieceId) {
            onPieceSelect(slide.piece.id);
        }
    }, [emblaApi, slides, selectedPieceId, onPieceSelect]);

    // Subscribe to carousel events
    useEffect(() => {
        if (!emblaApi) {
            return;
        }

        const onReInit = () => {
            if (!isExplicitReInitRef.current) {
                debugLogger.log("carousel:autoReInit", { count: pieces.length, singlePiece });
            }
        };

        emblaApi.on("select", onSelect);
        emblaApi.on("reInit", onSelect);
        emblaApi.on("slidesInView", updateSlidesInView);
        emblaApi.on("reInit", updateSlidesInView);
        emblaApi.on("reInit", onReInit);

        // Initial population
        updateSlidesInView();

        return () => {
            emblaApi.off("select", onSelect);
            emblaApi.off("reInit", onSelect);
            emblaApi.off("slidesInView", updateSlidesInView);
            emblaApi.off("reInit", updateSlidesInView);
            emblaApi.off("reInit", onReInit);
        };
    }, [emblaApi, onSelect, updateSlidesInView]);

    // Handle pieces array changes (e.g., reset adds all pieces back, or singlePiece boundary crossed)
    useEffect(() => {
        if (!emblaApi) {
            return;
        }

        const prevCount = prevPiecesCountRef.current;
        const currentCount = pieces.length;
        const prevSinglePiece = prevSinglePieceRef.current;
        const currentSinglePiece = currentCount <= 1;

        prevPiecesCountRef.current = currentCount;
        prevSinglePieceRef.current = currentSinglePiece;

        // If pieces count increased significantly (like a reset), reinitialize
        if (currentCount > prevCount + 1) {
            doExplicitReInit("count-jump", prevCount, currentCount);
            scheduleTimeout(() => {
                isScrollingRef.current = true;
                emblaApi.scrollTo(0, true);
                setActiveIndex(0);
                if (pieces[0]) {
                    onPieceSelect(pieces[0].id);
                }
                isScrollingRef.current = false;
            }, 0);
        }
        // When options change (loop/watchDrag), useEmblaCarousel auto-reinits early
        // (before dnd-kit's useDraggable effects settle). Our explicit second reInit
        // runs via setTimeout — after all MutationObserver callbacks and React effects
        // have settled — and re-centers the logical snap slide so that
        // watchDragYieldToActivePiece returns the correct value.
        else if (prevSinglePiece && !currentSinglePiece) {
            doExplicitReInit("single-to-multi", prevCount, currentCount);
        }
        // Symmetric: transitioning into single-piece mode (2+ → 1).
        else if (!prevSinglePiece && currentSinglePiece) {
            doExplicitReInit("multi-to-single", prevCount, currentCount);
        }
        // When piece count crosses the MIN_SLIDES_FOR_LOOP threshold (e.g. 2→3 or 3→2),
        // buildSlides changes the slide count (duplicated ↔ non-duplicated), triggering
        // Embla's MutationObserver. Same fix: an explicit second reInit via setTimeout.
        else if ((prevCount < MIN_SLIDES_FOR_LOOP) !== (currentCount < MIN_SLIDES_FOR_LOOP)) {
            doExplicitReInit("duplication-threshold-crossed", prevCount, currentCount);
        }
        // Catch-all: any other slide-count change (e.g. 8→7, 7→6, 5→4, 4→3).
        // Embla's MutationObserver fires for EVERY childList change on the carousel
        // track — not just at option-change thresholds. Without a second explicit
        // reInit, these auto-reinits can leave selectedScrollSnap() misaligned with
        // the visually centered slide, breaking watchDragYieldToActivePiece.
        else if (currentCount !== prevCount) {
            doExplicitReInit("slide-count-change", prevCount, currentCount);
        }
    }, [emblaApi, pieces, onPieceSelect, doExplicitReInit, scheduleTimeout]);

    // Scroll to selected piece when selection changes externally
    useEffect(() => {
        if (!emblaApi || isScrollingRef.current) {
            return;
        }

        const selectedRealIndex = pieces.findIndex(p => p.id === selectedPieceId);
        if (selectedRealIndex >= 0 && selectedRealIndex !== activeRealIndex) {
            // Find the first slide matching this real index
            const slideIndex = slides.findIndex(s => s.realIndex === selectedRealIndex);
            if (slideIndex >= 0) {
                isScrollingRef.current = true;
                emblaApi.scrollTo(slideIndex);
                setActiveIndex(slideIndex);
                // Reset flag after scroll animation would complete
                scheduleTimeout(() => {
                    isScrollingRef.current = false;
                }, 300);
            }
        }
    }, [emblaApi, selectedPieceId, pieces, slides, activeRealIndex, scheduleTimeout]);

    // Thumbnail strip: the piece in the active slide, and the pieces still in the carousel.
    // The strip sits outside the Embla viewport, so touches on it never reach Embla's drag handler.
    const activePieceId = slides[activeIndex]?.piece.id ?? null;
    const unplacedIds = useMemo(() => new Set(pieces.map(p => p.id)), [pieces]);
    // One tile per piece, in piece order, so a tile keeps its slot when the piece is placed.
    const stripPieces = useMemo(
        () => [...allPieces].sort((a, b) => a.id - b.id),
        [allPieces]
    );

    // Handle thumbnail tap - scroll to the first slide that holds that piece
    const scrollToPiece = useCallback((pieceId: PieceId) => {
        if (emblaApi) {
            const slideIndex = slides.findIndex(s => s.piece.id === pieceId);
            if (slideIndex >= 0) {
                emblaApi.scrollTo(slideIndex);
            }
        }
    }, [emblaApi, slides]);

    if (pieces.length === 0) {
        return (
            <CarouselContainer axis={axis}>
                {/* Empty state - all pieces placed */}
            </CarouselContainer>
        );
    }

    return (
        <CarouselContainer axis={axis}>
            <CarouselViewport ref={emblaRef} axis={axis} aria-roledescription="carousel">
                <CarouselTrack axis={axis} role="list">
                    {slides.map(({ piece }, index) => {
                        const slideState = getSlideState(index, activeIndex, slidesInView);
                        return (
                            <CarouselSlide key={`${piece.id}-${index}`} slideState={slideState} axis={axis} role="listitem">
                                <PieceWrapper>
                                    <DraggablePiece
                                        piece={piece}
                                        draggableId={`piece-${piece.id}-slide-${index}`}
                                        onClick={() => onPieceSelect(piece.id)}
                                        cellSizePx={pieceCellSizePx}
                                    />
                                </PieceWrapper>

                                <ControlsWrapper isActive={slideState === "active"} axis={axis}>
                                    <IconButton
                                        size="large"
                                        onClick={() => onRotatePiece(piece.id)}
                                        aria-label="Rotate clockwise"
                                        sx={controlButtonSx}
                                    >
                                        <RotateRightIcon />
                                    </IconButton>
                                    <IconButton
                                        size="large"
                                        onClick={() => onRotateCCWPiece(piece.id)}
                                        aria-label="Rotate counter-clockwise"
                                        sx={controlButtonSx}
                                    >
                                        <RotateLeftIcon />
                                    </IconButton>
                                    <IconButton
                                        size="large"
                                        onClick={() => onFlipHPiece(piece.id)}
                                        aria-label="Flip horizontal"
                                        sx={controlButtonSx}
                                    >
                                        <FlipIcon />
                                    </IconButton>
                                    <IconButton
                                        size="large"
                                        onClick={() => onFlipVPiece(piece.id)}
                                        aria-label="Flip vertical"
                                        sx={{ ...controlButtonSx, transform: "rotate(90deg)" }}
                                    >
                                        <FlipIcon />
                                    </IconButton>
                                </ControlsWrapper>
                            </CarouselSlide>
                        );
                    })}
                </CarouselTrack>
            </CarouselViewport>

            {/* Thumbnail strip - one fixed tile per piece, in piece order; placed pieces are dimmed */}
            <IndicatorContainer axis={axis} role="tablist" aria-label="Pieces">
                {stripPieces.map((piece, index) => (
                    <PieceThumbnail
                        key={piece.id}
                        piece={piece}
                        number={index + 1}
                        total={stripPieces.length}
                        isActive={piece.id === activePieceId}
                        isPlaced={!unplacedIds.has(piece.id)}
                        onSelect={scrollToPiece}
                    />
                ))}
            </IndicatorContainer>
        </CarouselContainer>
    );
};
