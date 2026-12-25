# Architecture Overview

This document describes the high-level architecture of the Calendar Puzzle application, with a focus on the separation between game logic and UI.

## Table of Contents

- [Architecture Principles](#architecture-principles)
- [Directory Structure](#directory-structure)
- [Common Layer (Pure Logic)](#common-layer-pure-logic)
- [Client Layer (UI)](#client-layer-ui)
- [Layout Architecture](#layout-architecture)
- [Drag and Drop System](#drag-and-drop-system)

---

## Architecture Principles

The codebase follows a clear separation of concerns:

1. **Pure Game Logic** (`src/common/`) - Framework-agnostic, testable, no DOM dependencies
2. **UI Layer** (`src/client/`) - React components, DOM interactions, presentation logic
3. **Backend** (`src/server/`) - Fastify server, database, authentication

```mermaid
flowchart TD
    Browser["Browser\n(React SPA)"]
    Server["Fastify Server\n(src/server/)"]
    Common["Common Layer\n(src/common/)"]
    Worker["Solver Worker\n(Worker Thread)"]
    DB[(PostgreSQL)]

    Browser -- "REST API + session cookie" --> Server
    Server -- "imports types & game logic" --> Common
    Browser -- "imports types & game logic" --> Common
    Server -- "spawns" --> Worker
    Worker -- "imports" --> Common
    Server -- "Drizzle ORM" --> DB
```

### Why This Separation?

- **Testability**: Pure functions are easy to test in isolation
- **Reusability**: Game logic can be used in different contexts (e.g., solver worker, tests)
- **Maintainability**: Clear boundaries make the codebase easier to understand and modify
- **Performance**: Pure functions can be memoized and optimized

---

## Directory Structure

```
src/
├─ common/                      # Pure game logic (NO DOM, NO React)
│  ├─ boardOperations.ts       # Pure board state operations
│  ├─ consts.ts                # Game constants (board layout, months)
│  ├─ difficulty/              # Difficulty level of a puzzle: the cut-offs, and the generated solution counts
│  ├─ dlx.d.ts                 # Type declarations for the DLX solver library
│  ├─ gameLogic.ts             # Core game rules and validation
│  ├─ hintTokens.ts            # Hint token rules: balance, hint decision, hint availability
│  ├─ initialize.ts            # Board/piece/game initialisation
│  ├─ modes/                   # A mode's board cells, piece ids and hint maximum, as data (easy, normal, hard)
│  ├─ pieceData.ts             # Piece shape definitions
│  ├─ progress/easy.ts         # Easy mode rules: the next unsolved day
│  ├─ progress/hard.ts         # Hard mode rules: streak days, the weekday of a date, the next unsolved puzzle
│  ├─ puzzle.ts                # Puzzle identity and its key
│  ├─ puzzleSolver.ts          # Normal mode solver (dlx, lists every solution)
│  ├─ solver/                  # Easy and hard mode solver (stops at the first solution), shared orientations
│  ├─ restPaths.ts             # API route path constants
│  ├─ restTypes.ts             # API request/response types
│  ├─ streakUtils.ts           # Streak and history calculation
│  ├─ types.ts                 # Type definitions
│  └─ utils/
│     └─ shapeHelpers.ts       # Pure shape analysis utilities
│
├─ client/                      # UI layer (React, DOM)
│  ├─ modes/                   # Mode switch: ModeContext (remembered mode, start puzzle), clientModes (keys, paths, rules and screens of a mode), ModeSwitch, switchPuzzle (the puzzle that a switch opens), hard/WeekdayRow
│  ├─ theme/                   # MUI theme, colour mode, and wood.ts (the wooden look: grain tiles, tokens, piece cell style)
│  ├─ components/              # React components
│  │  ├─ Board.tsx             # Game board component
│  │  ├─ BoardRecess.tsx       # Sunken floor behind the board cells (one square for each playable cell)
│  │  ├─ Piece.tsx             # Piece component
│  │  ├─ DraggablePiece.tsx    # dnd-kit draggable wrapper
│  │  ├─ PieceControls.tsx     # Rotate/flip controls
│  │  ├─ PlacementProgressBar.tsx # Progress bar: one segment per placed piece, in placement order
│  │  ├─ DatePicker.tsx        # Date navigation picker
│  │  ├─ StatsModal.tsx        # Statistics modal
│  │  ├─ HallOfFameModal.tsx   # Hall of fame modal
│  │  ├─ HelpModal.tsx         # Help/rules modal
│  │  ├─ IssueModal.tsx        # Bug report modal
│  │  ├─ LoginButton.tsx       # Google sign-in button
│  │  ├─ UserMenu.tsx          # User avatar menu: token balance, logout
│  │  ├─ HintButton.tsx        # Request hint; shows the token balance (auth-gated)
│  │  ├─ TokenCoin.tsx         # Hint token coin icon
│  │  ├─ TokenMenuBadge.tsx    # Token balance badge on the mobile menu button
│  │  ├─ TokenConfirmDialog.tsx # Confirm before spending a token
│  │  ├─ TokenIntroDialog.tsx  # Explains hint tokens (once per user, reopened from the user menu)
│  │  ├─ HardIntroDialog.tsx   # Announces the hard mode once (animated board; Try Hard or Not now)
│  │  ├─ TokenFlight.tsx       # Token flies from the board to the balance on a first solve
│  │  ├─ HintErrorToast.tsx    # Hint error toast (all layouts)
│  │  ├─ SolutionButton.tsx    # Reveal solution (auth-gated)
│  │  └─ DebugPanel.tsx        # Debug overlay (admin "Debug Logging" toggle)
│  ├─ layouts/                 # Layout-specific code
│  │  ├─ LayoutRoot.tsx        # Selects layout based on device
│  │  ├─ LayoutContext.tsx     # Provides layout info to children
│  │  ├─ types.ts              # LayoutType and LayoutConfig types
│  │  ├─ desktop/
│  │  │  └─ DesktopLayout.tsx  # HTML5 DnD layout
│  │  ├─ mobile-portrait/
│  │  │  └─ PortraitLayout.tsx # Portrait layout
│  │  ├─ mobile-landscape/
│  │  │  └─ LandscapeLayout.tsx # Landscape layout
│  │  └─ common/
│  │     ├─ useGameController.ts      # Game state controller (all layouts)
│  │     ├─ DndProvider.tsx           # @dnd-kit provider (mobile)
│  │     ├─ useDndAdapters.ts         # dnd-kit event adapter hooks
│  │     ├─ PieceCarousel.tsx         # Embla-based piece carousel (mobile)
│  │     ├─ MobileToolbar.tsx         # Shared mobile toolbar
│  │     ├─ boardScale.ts             # Board scale calculation logic
│  │     ├─ useBoardScale.ts          # Board scale hook (resize-aware)
│  │     ├─ useGameModals.ts          # Modal open/close state, token intro gating
│  │     ├─ useServerSync.ts          # Server sync (stats) and hint token grants
│  │     ├─ useSessionPersistence.ts  # Saved game save/restore
│  │     └─ useKeyboardShortcuts.ts   # Keyboard shortcut bindings
│  ├─ copy/
│  │  └─ hintTokenCopy.ts      # Hint token UI strings
│  ├─ context/
│  │  └─ UserContext.tsx       # Auth state (useUser hook)
│  ├─ hooks/                   # React hooks
│  │  ├─ useGameHistory.ts     # Undo/redo functionality
│  │  ├─ useGameSession.ts     # Saved game helpers (load/save/clear)
│  │  └─ useLayout.ts          # Responsive layout detection
│  ├─ pages/
│  │  └─ LandingPage.tsx       # Marketing/landing page
│  ├─ utils/                   # UI utilities
│  │  ├─ debugLogger.ts        # Circular-buffer debug logger
│  │  ├─ dragHelpers.ts        # DOM-aware drag utilities
│  │  ├─ encryption.ts         # Client-side payload encryption
│  │  ├─ measureUtils.ts       # DOM measurement helpers
│  │  └─ pieceColors.ts        # UI color definitions
│  └─ service/                 # API client
│     ├─ puzzleService.ts      # Game API calls
│     ├─ logService.ts         # Client-side log submission
│     └─ csrfService.ts        # CSRF token management
│
└─ server/                      # Backend (Fastify)
   ├─ app.ts                   # Server setup, plugins, middleware
   ├─ config.ts                # Startup config validation
   ├─ auth/                    # Passport OAuth + requireAuth middleware
   ├─ rest/                    # REST route handlers + JSON schemas
   ├─ service/                 # Business logic (solver, issue submitter)
   ├─ utils/                   # Server utilities (encryption, resource cache)
   ├─ workers/                 # Worker threads (DLX solver)
   └─ db/                      # Drizzle schema, migrations, token balance, one store per mode (db/stores)
```

---

## Common Layer (Pure Logic)

The common layer contains all game logic with **NO framework or DOM dependencies**.

### Key Modules

#### `boardOperations.ts`

Pure functions for manipulating board state:

```typescript
// Reconstruct board from saved pieces
rebuildGameState(pieces, date, isSolved): GameState

// Update board when moving a piece; stamps placedSeq on each placement
updateBoardAndPieces(piece, newPosition, currentBoard, currentPieces): { board, pieces }
```

**Usage**: All layouts (`DesktopLayout.tsx`, `PortraitLayout.tsx`, `LandscapeLayout.tsx`) use these functions via `useGameController.ts`.

**Benefits**:
- Eliminates ~60 lines of duplicate code
- Pure functions are unit-testable
- Single source of truth for board operations

#### `gameLogic.ts`

Core game rules and validation:

```typescript
// Transform piece shape based on rotation/flips
getTransformedShape(piece): boolean[][]

// Validate piece placement
isValidPlacement(board, piece, position): boolean

// Check if puzzle is solved
puzzleSolvedForDate(pieces): PuzzleDate | null

// Placed piece ids, oldest placement first
getPlacementOrder(pieces): PieceId[]
```

#### `utils/shapeHelpers.ts`

Pure shape analysis utilities:

```typescript
// Find top-left filled cell in a shape
findFirstFilledCell(shape): { x, y }

// Snap to nearest filled cell (for touch handling)
findNearestFilledCell(shape, fromX, fromY): { x, y } | null
```

**Why separate?** These functions replaced duplicated logic across 4 files:
- Reduced duplication (~40 lines)
- Makes them testable
- Centralizes shape analysis logic

#### `pieceData.ts`

Piece shape definitions (data only):

```typescript
export const PIECE_DATA: Record<PieceId, PieceData> = {
  1: { shape: [[true, false], [true, false], ...] },
  // ... 8 pieces total
}

export const getPieceShape = (id: PieceId): boolean[][] => ...
```

**Note**: Colors were moved to `client/utils/pieceColors.ts` (presentation layer).

---

## Client Layer (UI)

The client layer contains all UI code, including React components and DOM interactions.

### Embedded in Another Site

`kamario.games` shows the Production game in a frame. `context/EmbeddedContext.ts` detects any frame, and
the server CSP (`frameAncestors`) limits which sites can frame the game. Sign-in does not work there:

- **Sign in** opens `FullSiteDialog`, which links to `/?ref=embed` on the game's own origin. The dialog shows
  pictures of the Hall of Fame and the Hint button with made-up data (`FullSitePreviews`). A phone on its
  side leaves about 245px of height in the Kamario frame, so check that size after a change to the dialog.
- The "Sign in to..." tooltips show `EMBED_COPY.signInTooltip`.
- In the mobile menu, Hall of Fame, Statistics, Report a bug and Hint open `FullSiteDialog` instead.
- `service/analytics.ts` counts embedded views under the GoatCounter path `/embed`.

To test the embedded state in any environment, sign out (or use a private window), open the game and run
this in the browser console:
`document.body.innerHTML = '<iframe src="/" style="width:100vw;height:100vh;border:0"></iframe>'`.
This frame has the same origin as the game, so it does not reproduce the cookie and storage limits of a
frame on another site.

### Key Modules

#### `utils/dragHelpers.ts`

DOM-aware drag-and-drop utilities:

```typescript
// Find visual rect after CSS transforms
findVisualPieceRect(containerEl): { left, top, width, height } | null

// Convert pointer coordinates to cell position
calculateCellFromPointer(pointerX, pointerY, boardElement, scale, cellSize): Position | null
```

**Why in client?** These functions use `HTMLElement`, `getBoundingClientRect()`, and other DOM APIs.

#### `utils/pieceColors.ts`

UI color definitions:

```typescript
export const PIECE_COLORS: Record<PieceId, string> = {
  1: "#E07A5F", // Coral
  2: "#3D9970", // Teal
  // ... etc
}

export const getPieceColor = (id: number): string => ...
```

**Why separate from pieceData?** Colors are presentation logic, not game logic. This allows:
- Theme customization without touching game logic
- Different color schemes for different contexts
- Clear separation of data (shapes) from presentation (colors)

#### `hooks/useGameHistory.ts`

Undo/redo functionality using manual deep-cloning (spread operators):

```typescript
export function useGameHistory(initialState: GameState) {
  return {
    gameState,      // Current state
    pushState,      // Add new state to history
    updatePresent,  // Update current state
    undo,           // Go back
    redo,           // Go forward
    canUndo,        // Can we undo?
    canRedo,        // Can we redo?
    clearHistory    // Reset history
  }
}
```

---

## Backend (Server)

The server layer uses **Fastify 5** with plugins: helmet, CSRF, passport, rate-limit, session, and static file serving.

### Server Request Lifecycle

Each inbound HTTP request passes through Fastify hooks in a fixed order. The diagram below shows how the two rate limiters and the security middleware stack:

```mermaid
flowchart TD
    REQ([HTTP Request])
    REQ --> ON

    subgraph ON["onRequest"]
        POLY[Connection polyfill\nexisting]
        POLY --> RL1

        RL1{{"⛔ Rate Limiter 1\nhook: onRequest\nkey: request.ip\nmax: 20 / min\nonly when x-encrypted: true"}}
    end

    RL1 -- "x-encrypted != true → skip" --> PP
    RL1 -- "within limit" --> PP
    RL1 -- "over limit" --> E429A([429 Too Many Requests])

    PP[preParsing — body parsed]
    PP --> PV

    subgraph PV["preValidation (in registration order)"]
        DEC["Decryption hook\nRSA-OAEP + AES-GCM\nreplaces request.body"]
        DEC -- "fail" --> E400([400 Bad Request])
        DEC -- "success / no header" --> PASS
        PASS["Passport session restoration\nrequest.user set"]
        PASS --> CSRF["CSRF validation\nskip GET/HEAD/OPTIONS"]
        CSRF -- "invalid" --> E403([403 Forbidden])
    end

    CSRF -- "valid" --> SCHEMA

    SCHEMA["Schema Validation\nruns on decrypted body"]
    SCHEMA --> PH

    subgraph PH["preHandler"]
        RL2{{"⛔ Rate Limiter 2\nhook: preHandler\nkey: user.id ?? request.ip\nmax: 100 / min\napplies to all requests"}}
    end

    RL2 -- "within limit" --> HAND
    RL2 -- "over limit" --> E429B([429 Too Many Requests])

    HAND[Route Handler]
    HAND --> RES([HTTP Response])
```

**Why two rate limiters?**

- **Rate Limiter 1** (`onRequest`, IP-keyed) guards the decryption path. Without it, an attacker can trigger unlimited RSA private-key operations by sending many requests with `x-encrypted: true` — the global decryption hook fires at `preValidation`, before the user-keyed limiter runs. Limiter 1 only activates when that header is present.
- **Rate Limiter 2** (`preHandler`, user/IP-keyed) applies to all requests. It runs at `preHandler` because `request.user` (populated by passport's session deserialization) is only guaranteed to be set by that point.

---

### Database Outage

Anyone can load and play while the database does not answer. A signed-in player stays signed in.

Server:

- The session deserializer looks the user up for `/api/` and `/auth/` routes only, not for `/api/health`. When the
  lookup fails it returns the session user without admin rights and flags the request. It must not throw or return a
  falsy value: passport signs the user out in both cases.
- Routes that use the database take `requireDatabaseUser`, which answers 503 for a flagged request.
  `/api/auth/me` answers 200 with `accountDataAvailable: false` and no account data.
- The app pool has a connection timeout and a query timeout. Migrations use their own connection, without the query
  limit. A transaction takes its own client and destroys it on any error.
- The error handler sends no detail for a 5xx. A Google callback that hits a server error redirects to
  `/?error=auth_unavailable`, and the client says that sign-in is unavailable. A sign-in that the player does not
  complete, or a reused code, redirects with `auth_failed`, and the client says nothing.
- Migrations run before `listen`, so an app that restarts during an outage serves nothing until the database returns.

Client:

- `useSavingPause` enters "saving paused" when `/api/auth/me` says so, or when a call fails and `/api/health` answers
  503. It leaves the state when health answers 200 again.
- Each start and solve goes to `localStorage` first (`pendingSaves.ts`), tagged with the user. It is removed when the
  server confirms it or rejects it with 400. While any are left, the client retries each minute.
- A save names its user in the `x-expected-user` header. The server answers 409 when the login is another account,
  because a tab can outlive a sign-in made in another tab.
- While paused, Hint and Statistics are off, and a toolbar icon shows the state. On mobile the icon takes the place of
  the Hall of Fame button, which the drawer also offers.

---

## Layout Architecture

The app supports three layouts with two drag-and-drop implementations. All layouts share `useGameController.ts` for game logic.

### Desktop Layout (`DesktopLayout.tsx`)

- Uses **HTML5 Drag and Drop API**
- Simpler implementation
- Proven, stable, no external dependencies

**Why keep it?** Desktop drag-and-drop works well with native HTML5 API. No need for heavy library.

### Mobile Layouts (`DndProvider.tsx`)

- Uses **@dnd-kit** library
- Supports touch events with proper delays
- Handles portrait (`PortraitLayout.tsx`) and landscape (`LandscapeLayout.tsx`) orientations
- More complex but handles mobile edge cases

**Why @dnd-kit?** Mobile drag-and-drop requires:
- Touch event handling with activation delays
- Proper visual feedback (drag overlay)
- Collision detection
- Smooth animations

### Shared Pure Functions

Both implementations use the same pure functions from `common/`:
- `rebuildGameState()` - Board reconstruction
- `updateBoardAndPieces()` - Board updates
- `getTransformedShape()` - Piece transformations
- `isValidPlacement()` - Placement validation

**Benefits**:
- Consistent game logic across all layouts
- Reduced duplication (~100 lines)
- Bug fixes apply to all layouts
- Easier to test

---

## Drag and Drop System

### Overview

The drag-and-drop system has three layers:

1. **Shape Analysis** (`common/utils/shapeHelpers.ts`) - Pure functions
2. **DOM Utilities** (`client/utils/dragHelpers.ts`) - DOM-aware functions
3. **UI Components** (`Board.tsx`, `DndProvider.tsx`) - React components

### Key Concepts

#### Anchor Cell

The **anchor cell** is the cell within a piece that the user grabbed when starting the drag.

**Example**: User grabs the middle cell of a 3-cell piece. When dropped, the piece position is calculated as:
```
piecePosition = dropCell - anchorOffset
```

**Why important?** Without tracking the anchor:
- Pieces would snap to their top-left corner
- User would lose visual feedback of where they grabbed
- Rotated pieces would behave unexpectedly

#### Visual Rect vs Layout Rect

CSS transforms (rotate, flip) are **purely visual** - they don't change the element's layout dimensions.

**Problem**: `element.getBoundingClientRect()` on the wrapper returns the pre-transform rect, which can be wrong for rotated pieces.

**Solution**: `findVisualPieceRect()` finds the inner CSS Grid element, which accounts for transforms.

**Example**:
```
Piece shape: [[T,F], [T,F], [T,T], [T,F]]  // 4 rows × 2 cols
After 90° rotation: [[T,T,T,T], [F,T,F,F]]  // 2 rows × 4 cols

Wrapper rect: 2×4 (outdated, pre-transform)
Visual rect:  4×2 (correct, post-transform)
```

#### Empty Cell Handling

Users can touch transparent gaps in the piece grid (empty cells).

**Problem**: If anchor lands on an empty cell, the drag might fail.

**Solution**: `findNearestFilledCell()` snaps the anchor to the nearest filled cell using Manhattan distance.

**See also**: `docs/drag-drop-guidelines.md` for full details.

---

## Testing Strategy

### Unit Tests — Common Layer

Pure functions tested in isolation (no DOM, no React):

| File | What it covers |
|---|---|
| `test/common/boardOperations.test.ts` | Board state mutations |
| `test/common/hintTokens.test.ts` | Token balance, hint decision, hint availability |
| `test/common/gameLogic.test.ts` | Core rules, validation, transformations |
| `test/common/puzzleSolver.test.ts` | DLX solver algorithm |
| `test/common/firstSolution.test.ts` | Hard mode solver, and the solve check of the normal and hard modes |
| `test/common/easyMode.test.ts` | Easy mode board, a solution for every day, the next unsolved day |
| `test/common/hardProgress.test.ts` | Hard mode streak day and solve date rules |
| `test/common/modes.test.ts`, `puzzle.test.ts` | Mode definitions, puzzle keys |
| `test/common/shapeHelpers.test.ts` | `findFirstFilledCell`, `findNearestFilledCell` |
| `test/common/streakUtils.test.ts` | Streak and history calculations |
| `test/common/types.test.ts` | Type guard utilities |

### Unit Tests — Client Layer

React hooks and components tested with Jest + Testing Library:

| File | What it covers |
|---|---|
| `test/client/initialize.test.ts` | Game initialization |
| `test/client/useGameHistory.test.ts` | Undo/redo hook |
| `test/client/useGameSession.test.ts` | Saved game hook, one saved game for each mode |
| `test/client/ModeContext.test.ts` | The remembered mode, the start puzzle of a switch, and the rules in `clientModes` |
| `test/client/switchPuzzle.test.ts` | The puzzle that the mode switch opens |
| `test/client/useGameController.test.ts` | Solve detection, hint token flow, post-solve timing |
| `test/client/useGameModals.test.ts` | Token intro gating, the solve result, the solved-today notice |
| `test/client/useServerSync.test.ts` | Token grant on first solve; a solve that cannot be sent; hard solve date and replay |
| `test/client/puzzleService.test.ts` | Hint, completion and settings API calls |
| `test/client/pendingSaves.test.ts`, `savingPause.test.ts` | Saves kept during an outage; entering and leaving "saving paused" |
| `test/client/HintButton.test.ts`, `TokenFlight.test.ts` | Hint token components |

### Unit Tests — Server Layer

Server routes and services tested with Fastify's inject API:

| File | What it covers |
|---|---|
| `test/server/rest/authRest.test.ts` | Auth endpoints |
| `test/server/rest/hintRest.test.ts` | Hint endpoints (token spend, replay, 409 codes) |
| `test/server/rest/userRest.test.ts` | User settings endpoint |
| `test/server/rest/healthRest.test.ts` | Health endpoint (database check, cache, 503) |
| `test/server/service/solverService.test.ts` | Fixed hint sequence |
| `test/server/rest/statsRest.test.ts` | Stats endpoints |
| `test/server/auth/requireAuth.test.ts` | Auth middleware |
| `test/server/auth/databaseOutage.test.ts` | No sign-out, 503 routes, error bodies, failed sign-in |
| `test/server/db/normalStore.test.ts` | The connection of the hint transaction |
| `test/server/db/easyStore.test.ts` | Easy mode queries: the token of a first solve, the hint rules, the account list |
| `test/server/db/hardStore.test.ts` | Hard mode streak day, completion and hint spend with the shared balance |
| `test/server/rest/adminRest.test.ts` | Admin solution and Hall of Fame, in the normal and hard modes, with the 366 badge |
| `test/server/rest/easyRest.test.ts` | Easy mode routes: schemas, solve check, hint maximum |
| `test/server/rest/hardRest.test.ts` | Hard mode routes: schemas, solve date rules, replay, hint maximum |
| `test/server/dateUtils.test.ts` | Date parsing utilities |
| `test/server/staticFiles.test.ts` | Static serving: exact names only, no source maps |
| `test/server/service/issueSubmitter.test.ts` | Issue submission service |

### E2E Tests

Playwright tests for core flows only. The drag and solve specs prove that the game is playable in all three layouts:

| File | What it covers |
|---|---|
| `test/e2e/drag-drop.spec.ts` | Happy path and failing path drag-and-drop |
| `test/e2e/drag-stale-rect.spec.ts` | Rotated piece and empty-cell snap regressions |
| `test/e2e/solve.spec.ts` | Full signed-in solve, by hand, through to the next date |
| `test/e2e/solve-hard.spec.ts` | Full hard solve of Sat Dec 5, by hand, in every layout (helpers in `helpers/solveHelpers.ts`) |
| `test/e2e/undo-and-reset.spec.ts` | Reset, Undo and Redo in each layout's toolbar |
| `test/e2e/carousel-swipe.spec.ts` | A swipe moves the carousel, and a drag still starts (touch layouts) |
| `test/e2e/hint-tokens.spec.ts` | Free hint, confirmed token hint, no tokens left (desktop) |
| `test/e2e/keyboard-shortcuts.spec.ts` | Undo, Redo and Esc from the keyboard (desktop) |
| `test/e2e/first-visit-goal.spec.ts` | The goal sentence on a first visit (desktop) |
| `test/e2e/solved-today-notice.spec.ts` | Opening the game with today already solved (desktop) |
| `test/e2e/year-complete.spec.ts` | The year-complete screen (desktop) |

Tests run across three Playwright projects: `desktop`, `mobile-portrait`, `mobile-landscape`.

See [`docs/e2e-drag-drop-tests.md`](./e2e-drag-drop-tests.md) for detailed E2E test documentation.

---

## Future Improvements

### Potential Refactorings (Optional)

1. **Unify Desktop and Mobile DnD**
   - Explore using @dnd-kit for desktop too
   - Risk: desktop works perfectly now, why fix it?

### Benefits of Current Architecture

- ✅ Clear separation of concerns
- ✅ Minimal duplication
- ✅ 100% test coverage on core logic
- ✅ Both layouts work reliably
- ✅ Easy to understand and maintain

**Recommendation**: Current architecture is solid. Future refactorings should be motivated by specific pain points, not just "cleaner code."

---

## References

- [CLAUDE.md](../CLAUDE.md) - Development workflow and commands
- [drag-drop-guidelines.md](./drag-drop-guidelines.md) - Drag-and-drop implementation details
- [DESIGN.md](./DESIGN.md) - Database schema and API design
