# Calendar Puzzle

A puzzle game where players arrange pieces on a calendar board so that only one date, today's by default, stays uncovered. Built with React and Fastify.

![Calendar Puzzle Game](docs/resources/Screenshot-1.png)

## Game Overview

Each puzzle date is a different challenge:
- **Objective**: Place all 8 puzzle pieces on the board so that only the date cells (the month and day of the puzzle date) remain uncovered.
- **Puzzle dates**: The game opens on today's puzzle date. Any of the 366 puzzle dates can be played.
- **Controls**:
  - **Drag and Drop**: Move pieces onto the board.
  - **Rotate/Flip**: Use the controls on each piece to orient it correctly.
  - **Undo/Redo**: Use `Ctrl+Z` to undo and `Ctrl+Shift+Z` (or `Ctrl+Y`) to redo your moves.
  - **Reset**: Use the Reset button to clear the board. Undo brings it back.
- **Hint System**: Get help by requesting a hint that places one piece correctly.
- **Solution Reveal**: Stuck? Request the full solution (requires sign-in).
- **Statistics**: Track dates played, solved percentage, and streaks.
- **Easy mode**: A smaller board with only the 31 days, and 6 pieces. It has 31 puzzles, one for each day of the month, and no streak. The switch at the top opens it.
- **Hard mode**: A switch at the top changes to a bigger board that also has a weekday, with 10 pieces. It has 2,562 puzzles: every date comes with all 7 weekdays. Its progress, statistics and Hall of Fame are separate.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Material UI (MUI), Emotion
- **Backend**: Fastify 5, Node.js, Passport.js (Google OAuth)
- **Database**: PostgreSQL with Drizzle ORM
- **Solver**: DLX (Dancing Links) algorithm for exact cover problems, running in a worker thread

## Project Structure

```
calendar-puzzle/
├─ src/
│  ├─ client/      # React frontend (UI layer)
│  │  ├─ components/   # Shared UI components (Board, Piece, Modals, etc.)
│  │  ├─ layouts/      # Three layouts: desktop/, mobile-portrait/, mobile-landscape/
│  │  │  └─ common/    # Shared hooks and components across layouts
│  │  ├─ context/      # React context (auth state)
│  │  ├─ hooks/        # Custom hooks (game history, saved game, layout detection)
│  │  ├─ pages/        # Page-level components (LandingPage)
│  │  ├─ service/      # REST API client
│  │  ├─ theme/        # MUI theme and color mode
│  │  └─ utils/        # UI utilities (drag helpers, encryption, colors)
│  ├─ server/      # Fastify backend
│  │  ├─ auth/         # Passport.js OAuth configuration and middleware
│  │  ├─ db/           # Drizzle schema, migrations, repositories
│  │  ├─ rest/         # Route handlers and JSON schemas
│  │  ├─ service/      # Business logic (solver, issue submitter)
│  │  ├─ utils/        # Server utilities (encryption, resource cache)
│  │  └─ workers/      # Worker threads (DLX puzzle solver)
│  └─ common/      # Pure game logic — no DOM, no React
│     ├─ gameLogic.ts      # Core rules, validation, transformations
│     ├─ puzzleSolver.ts   # DLX-based solver
│     ├─ boardOperations.ts # Pure board state mutations
│     ├─ streakUtils.ts    # Streak and history calculations
│     ├─ types.ts          # GameState, Piece, and other types
│     └─ restTypes.ts      # API request/response contracts
├─ test/           # Unit, integration, and E2E tests
├─ docs/           # Documentation
└─ public/         # Static assets
```

## Available Scripts

### Development

| Script | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server (frontend only) |
| `npm run dev:all` | Start both frontend and backend in watch mode |

### Build

| Script | Description |
| :--- | :--- |
| `npm run build` | Build both client and server |
| `npm run build:client` | Build the React frontend |
| `npm run build:server` | Build the Fastify backend and worker scripts |
| `npm start` | Build everything, then start the production server |

### Testing

| Script | Description |
| :--- | :--- |
| `npm test` | Full test suite: type-check, eslint, jest, and Playwright E2E |
| `npm run jest` | Run unit tests with Jest |
| `npm run test:e2e` | Run Playwright E2E tests (headless) |
| `npm run test:e2e:headed` | Run E2E tests with browser visible |
| `npm run test:e2e:ui` | Run E2E tests with Playwright interactive UI |
| `npm run type-check` | TypeScript compile check (no emit) |
| `npm run eslint` | Lint `src/`, `test/`, and `scripts/` |
| `npm run eslint:fix` | Auto-fix lint issues |
| `npm run generate:solution-counts` | Count the solutions of every puzzle again, after a change to a board or a piece |

### Database

| Script | Description |
| :--- | :--- |
| `npm run db:generate` | Generate Drizzle migrations from schema |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:studio` | Open Drizzle Studio to explore the database |
| `npm run db:docs` | Generate DB documentation |

### Deployment

| Script | Description |
| :--- | :--- |
| `npm run deploy:dev` | Run the test gate, build, and deploy to the Dev LXC |
| `npm run deploy:production` | Run the test gate, build, and deploy to the Production LXC |
| `npm run backup:dev` / `backup:production` | Back up that environment's database |
| `npm run restore:dev` / `restore:production` | Restore a backup. See [DB_BACKUP_SETUP.md](docs/DB_BACKUP_SETUP.md). |

### Admin

| Script | Description |
| :--- | :--- |
| `npm run admin:add` | Grant admin role to a user |
| `npm run admin:remove` | Revoke admin role from a user |

### Storybook

| Script | Description |
| :--- | :--- |
| `npm run storybook` | Start Storybook dev server (port 6006) |
| `npm run build-storybook` | Build static Storybook site |

### Promo Video

| Script | Description |
| :--- | :--- |
| `npm run promo -- [MM-dd]` | Render the 15-second promo video for a date (default: today) to `promo/MM-dd.mp4`. Needs ffmpeg on PATH. Set `PROMO_GPU=true` in `.env` to draw on the GPU (about 3x faster, frames not bit-identical to the CPU render). |

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL (for backend features — hints, stats, OAuth)

### Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   Copy `.env.example` to `.env` and fill in your database and OAuth credentials.

3. **Run the application**:
   ```bash
   # Run both frontend and backend
   npm run dev:all
   ```

### Production

```bash
# Build client + server, then start
npm start
```

## Documentation

| Document | Description |
| :--- | :--- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture, layer separation, directory structure, testing strategy |
| [AUTH.md](docs/AUTH.md) | Google OAuth implementation, session management, protected endpoints |
| [DB_SCHEMA.md](docs/DB_SCHEMA.md) | Database tables and relationships |
| [SAVED_GAME.md](docs/SAVED_GAME.md) | Saved game in local storage (board state across reloads) |
| [drag-drop-guidelines.md](docs/drag-drop-guidelines.md) | Drag-and-drop implementation: anchor cell, visual rect, empty-cell snap |
| [e2e-drag-drop-tests.md](docs/e2e-drag-drop-tests.md) | Deterministic E2E drag-and-drop test suite (happy path + failing path) |
| [TODO.md](docs/TODO.md) | Open items and completed feature history |
| [DESIGN.md](DESIGN.md) | Visual design system: colours, typography, layout, component rules |
| [docs/DESIGN.md](docs/DESIGN.md) | Historical design elaborations for implemented features |

## License

ISC
