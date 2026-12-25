# Database Schema

This diagram shows the database tables and their relationships.

```mermaid
erDiagram
    solutions {
        varchar date_key PK
        jsonb pieces
    }

    users {
        varchar id PK
        boolean is_admin
        timestamp created_at
        jsonb settings
    }

    user_puzzle_stats {
        varchar user_id FK
        integer month
        integer day
        timestamp first_started_at
        timestamp first_completed_at
        integer hints_used
    }

    hard_solutions {
        integer month
        integer day
        integer weekday
        jsonb pieces
    }

    hard_puzzle_stats {
        varchar user_id FK
        integer month
        integer day
        integer weekday
        timestamp first_started_at
        timestamp first_completed_at
        integer hints_used
    }

    hard_streak_days {
        varchar user_id FK
        datestring solved_on
    }

    easy_puzzle_stats {
        varchar user_id FK
        integer day
        timestamp first_started_at
        timestamp first_completed_at
        integer hints_used
    }

    users ||--o{ user_puzzle_stats : "has"
    users ||--o{ hard_puzzle_stats : "has"
    users ||--o{ hard_streak_days : "has"
    users ||--o{ easy_puzzle_stats : "has"
```

## Tables

### solutions
Stores pre-calculated solutions for each day of the year.
- `date_key`: Format 'MM-DD' (e.g., '01-01').
- `pieces`: JSON representation of the solution pieces and their positions.

### users
Stores user information from Google OAuth.
- `id`: Unique Google ID string.
- `is_admin`: Flag for administrative access.
- `settings`: Per-user UI settings (`UserSettings` in `src/common/restTypes.ts`), e.g. `tokenIntroSeen`, `skipTokenConfirm`, `hardIntroSeen`. Defaults to `{}`.

### user_puzzle_stats
Tracks user progress and statistics for individual puzzles.
- `user_id`: Reference to the user.
- `month`: Part of the puzzle date (0-indexed: 0 = January).
- `day`: Part of the puzzle date (1–31).
- `first_completed_at`: Set once, on the first valid solve. Each non-null value earns one hint token.
- `hints_used`: Hints used for the date (0–7, `CHECK hints_used_range`). Every hint after the first costs one token.
- The token balance is not stored: it is the count of solved puzzles minus the sum of `max(hints_used - 1, 0)`, over this table, `hard_puzzle_stats` and `easy_puzzle_stats`.
- **Primary key**: Composite `(user_id, month, day)` — one row per user per date.

### hard_solutions
Hard mode solutions, cached after the first solve. One row for each puzzle.
- `weekday`: 0-6, Sunday is 0. A hard puzzle is a month, a day and a weekday.
- **Primary key**: Composite `(month, day, weekday)`.

### hard_puzzle_stats
Hard mode progress, one row for each user and puzzle. The token balance reads it together with the stats of the other modes.
- `hints_used`: 0–9, `CHECK hard_hints_used_range`.
- **Primary key**: Composite `(user_id, month, day, weekday)`.

### hard_streak_days
The real dates on which a user solved that day's hard puzzle. A replay adds a row here and no completion.
- **Primary key**: Composite `(user_id, solved_on)`.

### easy_puzzle_stats
Easy mode progress, one row for each user and puzzle. An easy puzzle is a day of the month, so there is no month. The solutions of the mode are not stored: the server keeps them in memory.
- `day`: 1–31.
- `hints_used`: 0–5, `CHECK easy_hints_used_range`.
- **Primary key**: Composite `(user_id, day)`.
