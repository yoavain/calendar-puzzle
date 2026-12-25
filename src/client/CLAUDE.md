# Frontend (`src/client/`)

## Visual Design

- Read the root [DESIGN.md](../../DESIGN.md) before you change anything visual. It holds the colours, typography, layout, component rules and the do's and don'ts.
- When a visual change alters a rule or a value in it, update `DESIGN.md` in the same change.

## Styling Convention

- **Sibling `Component.styled.ts` for non-trivial styling.** Any component whose styling exceeds roughly 20 lines (combined `styled()` declarations, `keyframes`, and inline `sx` literals) must move that styling into a sibling `Component.styled.ts` file. The `.tsx` keeps JSX + behavior; the `.styled.ts` exports the styled primitives.
- For components below the threshold, inline `styled()` / `sx` is fine — but if the same `sx` block is repeated more than twice, extract a styled component regardless of file size.
- `keyframes` always belong in the sibling `.styled.ts` (never inline in `.tsx`).
- Prefer theme tokens (`theme.game.radius.*`, `theme.spacing()`, `theme.palette.*`) over raw px / hex values inside `.styled.ts` files.

## Wooden Look

- The board is a walnut plate with dark tiles. The pieces are stained wood. Both themes draw them the same: they are physical objects. The table, the tray and the dialog paper follow the theme.
- `theme/table.ts` holds what is round the board: the table (oak in light, felt in dark), the piece tray and the dialog card, as `theme.game.table`. The table is a fixed `body::before` layer (`ColorModeContext.tsx`), so `body` stays transparent. `public/index.html` repeats its two base colours.
- Board marks (focus, keyboard cursor, drag-over) use `theme.game.wood.accent`. `palette.primary` is walnut in light, which does not show on the dark tiles.
- The dialog look is in the `theme.ts` overrides. Do not give a `DialogTitle` its own `sx` padding or colour.
- `theme/wood.ts` holds the whole look: the grain tiles, the tokens (`theme.game.wood`) and `woodPieceCell`, the one style of a piece cell. Use it for every surface that draws a piece.
- `installWoodGrain()` draws two grayscale grain tiles and a felt tile on a canvas at start-up. It puts them in the custom properties `--wood-grain-h`, `--wood-grain-v` and `--felt-noise` on the root. Call it before the first render (`index.tsx`, `.storybook/preview.tsx`). Without it the surfaces stay flat colours.
- Blend the grain with `background-blend-mode`, never `mix-blend-mode`. The second one makes a compositing layer for each of about 60 cells.
- A hint piece keeps its full colour and shows one brass lock (`LockMark`, on the cell that `lockCells` picks). The lock stays on a solved board. The solution view has no lock and is faded.
- A cell never changes its size or gets a margin. The tile gap, the seams and the rounded corners come from borders that are part of the cell, from inset shadows and from `border-radius`. The drop maths, `findVisualPieceRect` and the layout fit depend on the cell size.
- Corners are round only where two free sides meet. A side that touches the same piece gets a seam. Pass the neighbours to `woodPieceCell` with `woodNeighbours`.
- The grain runs along the long side of the base shape. A piece that is turned 90 or 270 degrees on the board uses the vertical tile (`piece.rotation % 180`). The pool turns the whole grid, so the grain turns with it.
- The two plain DOM drag images (`Piece.tsx`, `Board.tsx`) use `woodPieceCellCss`. The placement progress bar uses `woodPieceCell` for its blocks. The thumbnail strip, the stats bar, the year mosaic and the share canvas stay flat: they are colour swatches.
- The shadow of a pool piece sits on `PieceWrapper`, not on `PieceGrid`. The grid turns with the piece, and its shadow would turn too.
- The tray must not change a size. The desktop rim lies inside the old padding. The carousel rim is paint only (`trayEdge`).
- The win finale (`BoardFinale`) is an overlay. It changes no cell, takes no input and ends with nothing visible. `useBoardAnimations` sets it only when one placed piece solves the board. `solveTiming()` in `useGameController.ts` makes the confetti, the token flight and the stats dialog wait for it.

## Piece Carousel

- The thumbnail strip (`PieceThumbnail`, `IndicatorContainer`) sits outside the Embla viewport. Touches on it never reach Embla's drag handler. Keep it outside.
- `CAROUSEL_HEIGHT` (portrait) and `CAROUSEL_WIDTH` (landscape) feed `getAvailableBoardHeight` and `getAvailableBoardWidth`. A larger value shrinks the board and the pieces on phones where that side limits the board.
- The strip has one fixed tile per piece, in id order. A placed piece keeps its tile, dimmed, in its board orientation. The e2e tab index is the position of the piece in the mode's piece list. The normal ids 1-8 give the id minus one. The hard ids have gaps.
- A tile turns and flips like the carousel piece. Both use `useCumulativeRotation`, `buildPieceTransform` and `PIECE_TRANSFORM_TRANSITION`. Change them together.
- The landscape strip needs a fixed width. Without it the column grows to its intrinsic width and squeezes the slide. The landscape controls form a 2 x 2 grid.

## Modes

- A mode is data. `CLIENT_MODES` (`modes/clientModes.ts`) holds its storage keys, paths, titles and rules (months, weekday, stored puzzle, next puzzle, streaks, year screens). Shared code reads the table and never tests for `"hard"`.
- `ModeProvider` sits above the layout, and `<LayoutRoot key={mode}>` remounts the whole game on a switch. A switch carries the puzzle that opens (`setMode(mode, puzzle)`). The mode switch takes it from `puzzleForSwitch`: the same month and day, or the unfinished saved board of that date, which can have another weekday. An easy puzzle has no month, so `calendarDateOf` gives it the current one. A guest gets a saved board from the easy mode only when it is of that date, because a guest has no date picker.
- A switch plays a flip in two halves (`modes/flip.ts`). The old board turns edge-on in 200 ms, the mode changes, then the new board turns in over 280 ms. `ModeProvider` keeps the phase and writes it on the root element as `data-mode-flip`. The board and the piece pool react in CSS with `duringFlip`, and take no input during the flip. The flip is skipped for reduced motion, for the mode that is already chosen, and where `matchMedia` is missing. A board that arrives by the flip shows its tiles at once (`useRevealDelay`).
- There are two boards: `Board` for desktop and `MobileBoard` for the phones. Change both when a cell changes. They share `hooks/useBoardPieces.ts` for the piece grid and the wood props.
- A date is turned into a puzzle with `CLIENT_MODES[mode].puzzleOnDate`. It keeps only the month and day, so a puzzle of another mode is a valid argument, when it has a month.

## Drag-and-Drop Architecture

**Key patterns:**
- **Portal rendering**: `DragOverlay` is rendered via `createPortal` into `document.body` to escape CSS stacking contexts
- **Visual rect detection**: Uses `findVisualPieceRect` for accurate dimensions after CSS rotation/flip transforms
- **Empty cell handling**: `findNearestFilledCell` snaps the drag anchor to the nearest filled cell when the touch lands on a transparent gap

See [docs/drag-drop-guidelines.md](../../docs/drag-drop-guidelines.md) for full details and pitfalls.

## Known Issues (Mobile)

### Carousel/DnD Race Condition — intermittent drag cancellation

**Status: Substantially fixed. Three root causes identified and addressed.**

**Root cause (three compounding issues):**

1. **Embla auto-reinits for EVERY slide count change** — Embla's MutationObserver watches `childList` on the carousel track and fires `reInit()` whenever any slide is added or removed. This happens on every piece placement or removal, not just at option-change thresholds. The auto-reInit fires as a microtask (after React's effects), which can disrupt the dnd-kit / Embla listener state.

2. **`selectedScrollSnap()` mismatch after reInit in loop mode** — After a reInit where `loop` changes, Embla's `selectedScrollSnap()` may point to a duplicate-slide index while the visually centered slide is a different DOM node. `watchDragYieldToActivePiece` uses `slideNodes()[selectedScrollSnap()]` to identify the active slide. If mismatched, it returns the wrong value — Embla intercepts the touch and cancels the drag.

3. **Duplicate dnd-kit draggable IDs in the carousel** — `buildSlides()` duplicates pieces when `pieces.length < MIN_SLIDES_FOR_LOOP=3` (e.g. 1 piece → 3 slides `[p,p,p]`, 2 pieces → 4 slides `[p1,p2,p1,p2]`). All copies render `DraggablePiece` with `id="piece-X"`, causing multiple `useDraggable` registrations with the same ID. dnd-kit's last-mounted instance wins, so when the user touches the first (visible) slide, dnd-kit uses the rect of a different (possibly offscreen) slide for overlay positioning. The DragOverlay appears in the wrong location → user sees the piece "jump away" → lifts finger without moving → 0 moves, no drop.

**Fixes applied:**
- **`doExplicitReInit`**: runs via `setTimeout` (macrotask) after MutationObserver callbacks, ensuring our reInit is final. Also calls `scrollTo(selectedScrollSnap(), true)` after `reInit()` to re-sync the physical/logical snap position (fixes root cause #2). Applied to all count changes via a catch-all `slide-count-change` branch (fixes root cause #1).
- **Unique slide IDs**: `PieceCarousel` now passes `draggableId={\`piece-${piece.id}-slide-${index}\`}` to each `DraggablePiece`, ensuring dnd-kit always uses the correct element's rect even when slides are duplicated (fixes root cause #3).
- **`activatorEvent.target` lookup**: `DndProvider.handleDragStart` now uses `activatorEvent.target.closest('[data-piece-id]')` to find the exact touched element for visual rect calculation, instead of `document.querySelector` which always returns the first DOM node.

**Symptom:** On mobile, after placing or removing a piece (especially when count crosses 1 or 3), the next drag fires `dnd:dragStart` but produces 0 `dnd:dragMove` events and `dnd:dragEnd` with `dropType:"cancel"` and no `ctrl:handlePieceDrop`. The piece doesn't move.

**Transitions covered:**
- `single-to-multi` (1 → 2+): options change (loop/watchDrag) ✅
- `multi-to-single` (2+ → 1): options change (loop/watchDrag) ✅
- `duplication-threshold-crossed` (2 ↔ 3): slide count changes ✅
- `slide-count-change` (all other N → N±1): Embla MutationObserver fires ✅
- `count-jump` (large count increase, e.g. reset) ✅

**Key implementation files:**
- `src/client/layouts/common/PieceCarousel.tsx` — `watchDragYieldToActivePiece`, `doExplicitReInit`, pieces-change effect, and unique `draggableId` per slide
- `src/client/components/DraggablePiece.tsx` — `draggableId` prop for dnd-kit ID override
- `src/client/layouts/common/DndProvider.tsx` — dnd-kit sensor configuration, `activatorEvent.target` lookup
- `src/client/utils/debugLogger.ts` — circular-buffer debug logger
- `src/client/components/DebugPanel.tsx` — floating overlay (activate via the admin "Debug Logging" toggle in the hamburger menu; state persisted in `localStorage` key `puzzle:debugEnabled`); dumps logs to a downloaded JSON file

**Debugging:** Enable debug logging via the admin "Debug Logging" toggle in the hamburger menu, reproduce the failed drag, press "Dump Log". Look for a `dnd:dragStart` with 0 `dnd:dragMove` events followed by `dnd:dragEnd` with no `ctrl:handlePieceDrop`. Also check for `carousel:autoReInit` events — each should be followed by a `carousel:reInit` (from `doExplicitReInit`) a few ms later.
