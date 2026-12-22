# Design Document

This document provides detailed design elaborations for the features and improvements listed in [TODO.md](TODO.md). Each section describes the rationale, approach, and low-level implementation details for planned work.

---

## Architecture Overview

> **Note:** This section describes the original plan. The project was implemented with three directories under `src/` — `client/`, `server/`, and `common/`. The planned `resources/` subdirectory was never created; static assets are served from `public/` instead. See [ARCHITECTURE.md](ARCHITECTURE.md) for the current layout.

The project was restructured with three main directories under `src/`:

```
calendar-puzzle/
└── src/
    ├── client/      # React frontend
    ├── server/      # Fastify backend (serves client files)
    └── common/      # Shared types and validation logic
```

### Data Flow

```
┌─────────────────────────────────────────────────┐
│                 Server (Fastify)                 │
│  ┌───────────────┐      ┌───────────────────┐   │
│  │ Serves static │      │    REST API       │   │
│  │ client files  │      │   /api/*          │   │
│  └───────────────┘      └───────────────────┘   │
└──────────────────────────┬──────────────────────┘
                           │ imports
                           ▼
┌─────────────┐      ┌─────────────────────────────┐
│   Client    │      │           Common            │
│   (React)   │─────►│  (Types, Validation, etc.)  │
└─────────────┘      └─────────────────────────────┘
```

---

## Backend

### Project Restructuring

Reorganize the existing `src/` folder into `client/`, `server/`, and `common/` subdirectories. The Fastify server will serve the client build and static files from `public/`.

**Low-level design (as implemented):**
- Created `src/client/`, `src/server/`, `src/common/` directories.
- Moved original `src/` contents (components, hooks, utils, etc.) into `src/client/`.
- Static assets remain in `public/`; Fastify serves the built client app and static assets from `build/` and `public/`.
- Configure TypeScript project references for shared code.
- Update build scripts and CI/CD pipelines.

### User Authentication

> **Note:** This subsection captures the original plan. The implementation diverged — see [AUTH.md](AUTH.md) for the authoritative description. Key differences: only Google is supported (no GitHub); `@fastify/passport` + `passport-google-oauth20` is used (not `@fastify/oauth2`); `@fastify/secure-session` is used (not `@fastify/session`); routes are `/auth/google`, `/auth/google/callback`, `/auth/logout` (not `/api/auth/login/:provider` etc.).

Implement OAuth-based authentication using trusted providers (Google, GitHub). No username/password authentication to reduce security burden.

**Original low-level design:**
- Use `@fastify/oauth2` plugin for OAuth flows.
- Support Google and GitHub as initial providers.
- Store user sessions using `@fastify/session` with secure cookie settings.
- Create a `users` table with fields: `id`, `provider`, `provider_id`, `email`, `display_name`, `created_at`, `updated_at`.
- On successful OAuth callback, create or update user record and establish session.
- Provide `/api/auth/login/:provider`, `/api/auth/callback/:provider`, and `/api/auth/logout` endpoints.

### Database Schema

> **Note:** This subsection captures the original plan. The implemented schema differs — see [DB_SCHEMA.md](DB_SCHEMA.md) for the authoritative description. Key differences: the user-progress table is `user_puzzle_stats` (not `users_results`) with composite PK `(user_id, month, day)` and columns `first_started_at`, `first_completed_at`, `hints_used` (hints used per date, 0–7) — no `solution_state` JSONB. No PII (email, display name) is stored in the `users` table; only the Google ID, an `is_admin` flag and a `settings` JSONB of UI preferences.

Design a relational schema to track users and their puzzle completion history.

**Original low-level design:**
- Use PostgreSQL as the database.
- Tables:
  - `users`: `id` (UUID), `provider`, `provider_id`, `email`, `display_name`, `created_at`, `updated_at`
  - `users_results`: `id` (UUID), `user_id` (FK), `puzzle_date` (DATE), `completed_at` (TIMESTAMP), `solution_state` (JSONB)
- Add unique constraint on `(user_id, puzzle_date)` to prevent duplicate completions.
- Use `solution_state` to store the final board state for verification.

### Original API Design (Historical)

> **Note:** The table below is the original design plan and is superseded by the implemented API.
> See the API Endpoints table in [CLAUDE.md](../CLAUDE.md) for the current routes, methods, and auth requirements.

**Original design (for historical reference):**

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/auth/login/:provider` | GET | No | Initiate OAuth flow |
| `/api/auth/callback/:provider` | GET | No | OAuth callback handler |
| `/api/auth/logout` | POST | Yes | End user session |
| `/api/auth/me` | GET | Yes | Get current user info |
| `/api/results` | POST | Yes | Submit completed puzzle |
| `/api/results` | GET | Yes | Get user's completion history |
| `/api/solver` | POST | Yes | Get full solution for a date |
| `/api/hint` | POST | Yes | Get a single valid move |

**Key differences from implementation:**
- OAuth routes are `/auth/google` and `/auth/google/callback` (not `/api/auth/...`)
- `/api/results` was split into `POST /api/stats/start` and `POST /api/stats/complete`
- `/api/solver` became `GET /api/admin/solution/:date`
- `/api/hint` uses `PUT`, not `POST`

### Solver and Hint APIs

> **As implemented:** `puzzleSolver.ts` lives in `src/common/` (pure DLX algorithm, no DOM/Node deps). It is invoked server-side only from a worker thread at `src/server/workers/puzzleSolverWorker.ts`, orchestrated by `src/server/service/solverService.ts`. The solver endpoint is `GET /api/admin/solution/:date` (admin-only). Hints use hint tokens:
>
> - `PUT /api/hint` takes `{ month, day, hintNumber }` (1–7) and returns `{ pieces, tokenBalance }`: every hint so far, in a fixed order per date, plus the new balance. Hint #1 is free; each later hint costs one token. A `hintNumber` the user already has is a free replay. Refusals are `409` with `{ error, code, tokenBalance }`, `code` one of `STALE_HINT_NUMBER`, `ALREADY_SOLVED`, `NO_TOKENS`.
> - `GET /api/hint/:date/state` returns `{ pieces }`: every hint used for the date.
> - The balance is derived, never stored: solved dates minus every hint after the first on each date (`src/common/hintTokens.ts`). `POST /api/stats/complete` returns `tokenGranted: true` only for the first solve of a date. `GET /api/auth/me` returns `tokenBalance` and `settings`.
> - `PATCH /api/user/settings` stores the per-user `tokenIntroSeen`, `skipTokenConfirm` and `hardIntroSeen` flags.

Move the puzzle solver to the server and expose it through authenticated endpoints.

**Original low-level design:**
- Move `puzzleSolver.ts` to `server/src/services/`.
- Keep solver logic unchanged but run it server-side only.
- Solver endpoint returns the complete solution.
- Hint endpoint:
  - Run solver to find a valid solution.
  - Compare current board state to solution.
  - Return one piece placement that moves toward the solution.
  - Randomize which valid move to return for variety.

### Error Handling and Logging

> **As implemented:** Fastify's built-in `pino` logger is enabled (`logger: true` in `src/server/app.ts`). Routes return structured `{ error: string }` responses with appropriate HTTP codes. `@fastify/sensible` is **not** installed; standard `reply.code(...).send({ error })` is used directly. No custom domain error classes have been created.

Implement consistent error handling and structured logging.

**Original low-level design:**
- Use `@fastify/sensible` for standardized HTTP errors.
- Create custom error classes for domain-specific errors (e.g., `PuzzleNotSolvableError`).
- Use `pino` (built into Fastify) for structured JSON logging.
- Log levels: `error` for failures, `warn` for retries, `info` for requests, `debug` for development.
- Add request ID tracking for tracing.
- Return user-friendly error messages; log detailed errors server-side.

---

## UX/UI Improvements

### Visual Feedback for Invalid Moves

When a user attempts to place a piece in an invalid position, provide immediate visual feedback such as a brief shake animation and a red highlight on the piece or board cell. This helps users understand why their action was not accepted and improves the learning curve for new players.

**Low-level design:**
- Add a state variable (e.g., `invalidDrop`) to the relevant component to trigger feedback.
- Use CSS animations (e.g., `@keyframes shake`) and conditional class names for the shake and red highlight.
- Reset the feedback state after a short timeout (e.g., 500ms).
- Update the drop handler to set this state when a move is invalid.

### Enhance Piece Rotation and Flip Controls

Add clear visual indicators (such as arrow or flip icons) to the rotation and flip controls. Consider implementing keyboard shortcuts (e.g., R for rotate, H for horizontal flip, V for vertical flip) to make the controls more accessible and efficient for power users.

**Low-level design:**
- Replace text buttons with icon buttons using SVGs or a UI library.
- Add `tabIndex` and `aria-label` for accessibility.
- Add event listeners for keyboard shortcuts in the main game component.
- Show tooltips on hover/focus for each control.

### Improve Drag and Drop

While dragging a piece, overlay the board with a semi-transparent highlight on valid drop zones. When hovering over a legal cell, add a subtle highlight to indicate where the piece can be placed. This makes the drag-and-drop experience more intuitive and user-friendly.

**Low-level design:**
- Calculate valid drop zones in the drag start handler and store them in state.
- Render a semi-transparent overlay on valid cells using conditional class names.
- Add CSS for the highlight effect.
- Clear the overlay state on drag end.

### Improve Mobile Responsiveness

Ensure the UI is touch-friendly for mobile users. Add larger touch targets for controls, implement pinch-to-zoom for the game board, and allow swipe gestures for rotating or flipping pieces. This will make the game more enjoyable and accessible on smartphones and tablets.

**Low-level design:**
- Use CSS media queries to adjust layout and control sizes for small screens.
- Add touch event handlers for drag, rotate, and flip actions.
- Use a library (e.g., Hammer.js) or React hooks for pinch and swipe gestures.
- Test and adjust hit areas for all interactive elements.

### Accessibility Improvements

Add ARIA labels and roles to interactive elements for better screen reader support. Implement full keyboard navigation for all game controls. These changes will make the game more inclusive.

**Low-level design:**
- Audit all interactive elements for ARIA attributes and roles.
- Ensure all controls are reachable and usable via keyboard (tab, enter, space, arrow keys).
- Test with screen readers and keyboard-only navigation.

### High Contrast Mode

Provide a high contrast mode for users with visual impairments, improving visibility and readability.

**Low-level design:**

**Toggle mechanism:**
- Add a high contrast toggle button in the settings/header area
- Store preference in localStorage (`calendar-puzzle-high-contrast`)
- Respect `prefers-contrast: more` media query as default

**Color scheme:**
```css
:root[data-high-contrast="true"] {
  --bg-primary: #000000;
  --bg-secondary: #1a1a1a;
  --text-primary: #ffffff;
  --text-secondary: #e0e0e0;
  --border-color: #ffffff;
  --accent-color: #ffff00;        /* High visibility yellow */
  --success-color: #00ff00;       /* Bright green */
  --error-color: #ff0000;         /* Bright red */
  --piece-border: 2px solid #fff; /* Clear piece boundaries */
}
```

**Visual adjustments:**
- Increase border widths on pieces and board cells (2px minimum)
- Use solid colors instead of gradients
- Ensure minimum 7:1 contrast ratio for text (WCAG AAA)
- Add visible focus indicators (3px outline)
- Remove or simplify shadows that reduce clarity
- Use patterns/textures in addition to colors for piece differentiation

### Visual Polish

Add smooth transitions and animations for piece movements, grid highlights when hovering over the board, and subtle shadow effects to pieces to create a sense of depth. These enhancements will make the game feel more modern and visually appealing.

**Low-level design:**
- Add CSS transitions for transform, opacity, and box-shadow on pieces and cells.
- Add hover/focus styles for board cells.
- Use box-shadow or filter for piece depth.
- Optimize animation performance with `will-change` and hardware acceleration.

### Game State Feedback

Clearly indicate the currently selected piece with a highlight or border. Visually distinguish between pieces that have been placed on the board and those still in the pile. Optionally, highlight pieces that can still be moved to help users strategize.

**Low-level design:**
- Add a `selected` state and conditional class for the selected piece.
- Style placed pieces differently (e.g., opacity, border, or color).
- Optionally, add a filter or highlight for movable pieces.
- Update the rendering logic in the board and piece components.

### Help System

Add a tutorial overlay for first-time users, tooltips for game controls, and a help button that explains the game rules and controls. This will lower the barrier to entry for new players and reduce confusion.

**Low-level design:**
- Create a modal or overlay component for the tutorial.
- Store a flag in localStorage to show the tutorial only for new users.
- Add tooltip components to controls using a library or custom implementation.
- Add a persistent help button that opens a rules/instructions modal.

### Theme Consistency

Ensure the color scheme is cohesive and works well in both light and dark modes. Add smooth transitions when toggling themes to create a polished and professional feel throughout the application.

**Low-level design:**
- Define color variables for both light and dark themes in CSS or a theme provider.
- Use CSS transitions for background, color, and border changes.
- Audit all components for theme compatibility and adjust as needed.
- Test theme switching for smoothness and visual consistency.

### Confetti Animation on Puzzle Completion

> **As implemented:** Confetti fires via `fireConfetti()` in `src/client/layouts/common/useGameController.ts` using `canvas-confetti`. The success modal was removed; confetti is the sole completion celebration (commit 461048e). **Known gap:** `prefers-reduced-motion` is not currently checked — the animation plays regardless of the user's motion preference.

Celebrate the user's success with a satisfying confetti animation when they complete the puzzle. This provides positive reinforcement and makes the achievement feel rewarding.

**Low-level design:**
- Use a lightweight confetti library (e.g., `canvas-confetti` or `react-confetti`).
- Trigger the animation when the puzzle is solved (all pieces placed correctly).
- Configure confetti to burst from the center of the screen with puzzle-themed colors.
- Animation should last 2-3 seconds and not block user interaction.
- Ensure the animation respects `prefers-reduced-motion` for accessibility.
- Clean up canvas/DOM elements after animation completes to prevent memory leaks.

---

## Features

### Saved Game (Local Storage)

Persist game state locally for all players (logged in or not) to prevent progress loss on page reload.

**Low-level design:**

**Storage key:** `calendar-puzzle-session` for the normal mode. The hard mode and the other keys are in [SAVED_GAME.md](SAVED_GAME.md).

**Implemented data structure** (see `src/client/hooks/useGameSession.ts`):
```typescript
interface SessionData {
  date: PuzzleDate;    // { month: number; day: number }
  pieces: Piece[];     // Full piece array with positions/transforms
  isSolved: boolean;
}
```

> **Note:** The original design included `playedDates` and `completedDates` arrays in localStorage. In the implemented version these are server-side only (stored in the `userPuzzleStats` PostgreSQL table for authenticated users). The saved game only stores the board of one puzzle date.

**Behavior:**
- **On page load:** Restore the saved board if its puzzle date matches today's puzzle date; otherwise start fresh.
- **On board change:** Save the full piece array and solved flag.
- **On revealed solution:** Clear the saved game (prevent restoring a revealed solution).

---

### Progress

The progress bar tells the story of the solve: one colored segment per piece on the board, left to right in the order the player placed them.

**Placement order (`src/common/`):**
- `Piece.placedSeq` is the piece's placement number (1 = first). It is absent when the piece is off the board.
- `updateBoardAndPieces` sets it to one more than the highest `placedSeq` on the board at each placement, and clears it on removal. Every placement path goes through this function: drag, tap, hint, persistent-hint reload.
- Moving a piece to another board cell counts as a new placement, so the piece moves to the right end.
- `getPlacementOrder(pieces)` returns the placed piece ids sorted by `placedSeq`. Placed pieces without one (sessions saved before the field existed, a revealed solution) sort first, by id.
- The number lives on the pieces, so undo/redo history and the localStorage session carry it with no extra code. The server ignores it: Fastify's default Ajv removes the unknown field from `POST /api/stats/complete`.

**UI (`PlacementProgressBar.tsx`):**
- One equal slot per piece of the puzzle (8 in the normal mode). Each placed piece fills one (12.5%) in its `PIECE_COLORS` color.
- No visible count. Faint slots in the groove, one per piece, show how many pieces are left.
- A new segment grows in from the left (150ms, linear). Segments that appear in the same render (first load, reload) grow one after another, left to right. A single new placement starts at once. No animation under `prefers-reduced-motion: reduce`.
- `role="progressbar"`, `aria-valuenow` = percent in 12.5 steps, `aria-valuetext` = "N of 8 pieces placed".

---

### Statistics

> **As implemented:** Stats are stored server-side in the `userPuzzleStats` PostgreSQL table for authenticated users and fetched via `GET /api/auth/me`. `SuccessPopup.tsx` was never created; completion is celebrated with confetti and a deferred `StatsModal`. The localStorage-based design below is historical.

Track and display game statistics for all users, stored in browser session (localStorage). This works independently of authentication.

**Low-level design:**

**Metrics calculation (from session data):**
```typescript
interface GameStats {
  played: number;        // playedDates.length
  won: number;           // completedDates.length  
  winPercent: number;    // (won / played) * 100
  currentStreak: number; // Consecutive completed days ending today/yesterday
  maxStreak: number;     // Longest consecutive completed days ever
}

function calculateStats(session: SessionData): GameStats {
  const played = session.playedDates.length;
  const won = session.completedDates.length;
  const winPercent = played > 0 ? (won / played) * 100 : 0;
  
  const sortedDates = session.completedDates
    .map(d => new Date(d))
    .sort((a, b) => b.getTime() - a.getTime());
  
  const currentStreak = calculateCurrentStreak(sortedDates);
  const maxStreak = calculateMaxStreak(sortedDates);
  
  return { played, won, winPercent, currentStreak, maxStreak };
}
```

**Streak calculation:**
- Current streak: Count consecutive days backwards from today (or yesterday if today not completed)
- Max streak: Iterate through sorted dates, track longest consecutive sequence
- A "day" boundary is midnight local time

**Success popup display:**
- Trigger popup when puzzle is completed (all 41 cells covered)
- Show statistics grid:
  ```
  ┌─────────────┬─────────────┐
  │   Played    │  Solved %   │
  │     42      │    85%      │
  ├─────────────┼─────────────┤
  │ Current     │   Max       │
  │ Streak      │   Streak    │
  │     5       │     12      │
  └─────────────┴─────────────┘
  ```
- Include share button (copy stats to clipboard)
- Include "Play next date" button

**Component location:** Create `SuccessPopup.tsx` or update existing completion modal

---

### Hint Tokens

The first hint on each date is free. Hints 2 to 7 cost one token each. A player earns one token the
first time they solve a date. The API and the balance rule are under [Solver and Hint APIs](#solver-and-hint-apis).
All player-facing strings live in `src/client/copy/hintTokenCopy.ts`.

- **Hint button**: the balance sits inside the button, after a divider, as a gold coin and a count.
  The tooltip names the cost or the reason the button is disabled. While saving is paused (see
  [ARCHITECTURE.md](ARCHITECTURE.md), Database Outage), the button is disabled and shows no balance.
- **Mobile**: the Hint button is in the drawer, so a gold badge on the menu button also shows the balance.
- **Confirm dialog**: hint 2 and later ask first, unless the player ticked "Don't ask me again"
  (`users.settings.skipTokenConfirm`). The user menu then offers "Ask before spending a token", which clears the flag.
- **Intro dialog**: shown once per player (`users.settings.tokenIntroSeen`), only when no other dialog is
  open. The user menu reopens it.
- **Hard mode announcement** (`HardIntroDialog.tsx`, rules in `useHardIntro.ts`): shown once per player, from the
  second visit of a browser on. A first visit never shows it. A signed-in player sees it when the browser flag
  and `users.settings.hardIntroSeen` are both unset, and after the token introduction. Either one set keeps it closed.
  It waits for every other dialog, and the solved notice waits for it. It does not show in a frame on another site
  or in the hard mode. Closing it by any means sets both flags. **Try Hard** also switches to the hard mode.
- **Token flight** (`TokenFlight.tsx`): on a first solve, a 26px coin pops at the board center (scale 0 to
  1.2 in the first 18%) and flies straight to the balance (`[data-token-target]`), ending at scale 0.6.
  It takes 850 ms, `ease-in-out`. The balance count then pulses (scale 1.4, 320 ms). With reduced motion,
  or with no visible target, the token lands at once.
- **Balance during the flight**: the token counts in the balance from the grant. The shown balance holds it
  back until the landing.
- **Post-solve timing**: the win sweep runs 0 to about 1020 ms. The finale (`BoardFinale.tsx`) runs over it
  and ends at 3000 ms. Confetti, shaped like the pieces, fires at 1500 ms. The flight starts no earlier than
  2600 ms. When a token is expected, the stats dialog waits for the server to answer the save. With a token
  it opens 250 ms after the landing (4500 ms if a granted token never lands). Without one it opens at
  3000 ms, or at the answer if that comes later. A failed save opens no dialog. When no token is expected,
  stats opens at 3000 ms. With reduced motion there is no finale: plain confetti fires at 400 ms, the flight
  starts from 1050 ms, stats opens at 1500 ms, and the fallback is 3000 ms. That dialog names the solved date and offers the next
  unsolved one.
- **Today already solved**: on load, a notice offers the next unsolved date, without blocking the board.
  It waits for any open dialog, gives way to a hint error, and closes after 8 s or on a date change.
- **Errors**: hint errors show as a toast in every layout (5 s). A stale hint number shows nothing: the
  board adopts the server's hints.
- **Hints from the server**: on load, on a date change and on reset, the board adopts the server's hints
  for its date when they differ (hints used on another device, or a server restored from a backup). The
  Hint button shows as loading until the server answers. If a load clears the player's own pieces, the
  same toast says so.
- **Reset and Undo**: Reset clears the player's pieces and keeps the hints locked, as one undo step. Hints
  themselves cannot be undone, so adopting a new hint from the server clears the history. Reset on a solved
  board has no undo step.

### Personal Statistics Dashboard

> **As implemented:** The dashboard is `StatsModal`. It shows dates played, solved percentage, current and max streak, and an overall progress bar (solved / 366). The data is `playedDates` and `completedDates` from `UserContext`, which are server-side data of logged-in players. **Not built:** the year heatmap, click-to-navigate, solve time, a `/api/stats` endpoint, and stats for anonymous players. The design below describes what is still open.

Provide players with a comprehensive dashboard showing their solved dates across the year.

**Low-level design:**
- Create a new `StatsPage` or `StatsModal` component.
- Display a year calendar heatmap showing solved vs. unsolved dates.
- Show key metrics:
  - Puzzle dates solved (X / 366)
  - Share of puzzle dates solved
  - Current streak
  - Longest streak
  - Average solve time (if tracking time)
- Use color coding: green for solved, gray for unsolved, gold for today.
- Allow clicking on a date to navigate to that puzzle.
- For logged-in users: Fetch stats from `/api/stats` endpoint.
- For anonymous users: Calculate from localStorage.
- Cache stats client-side and invalidate on a new solve.