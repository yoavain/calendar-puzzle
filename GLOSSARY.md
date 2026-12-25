# Calendar Puzzle

A web version of the physical calendar puzzle: the player arranges a fixed set of pieces on a board so that only the month and day of a chosen date stay uncovered. Logged-in players get hints, progress tracking and streaks.

## Language

### The puzzle

**Puzzle date**:
A month-and-day slot, such as Mar 14, with no year. There are 366 of them, and Feb 29 is always one. Any puzzle date can be played, not only today's.
_Avoid_: Daily puzzle, calendar date, day

**Mode**:
One of three ways to play: **Easy**, **Normal** or **Hard**. Each mode has its own board, its own pieces, its own progress, statistics, Hall of Fame and saved board. Hint tokens are the exception: one balance serves every mode. A switch at the top of the game changes the mode and keeps the month and day. The Easy mode keeps the day only.

**Puzzle**:
One thing to solve in one mode. Each mode names its puzzles in its own way: an easy puzzle is a day, a normal puzzle is a puzzle date, and a hard puzzle is a puzzle date and a weekday.

**Easy puzzle**:
A puzzle of the Easy mode: a day of the month, 1 to 31. The board has no months, so the same easy puzzle fits every month. The player leaves one cell uncovered. There are 31 easy puzzles.
_Avoid_: Easy date

**Hard puzzle**:
A puzzle of the Hard mode: a month, a day and a weekday. The board has an extra row of weekday cells, and the player leaves three cells uncovered: the month, the day and the weekday. There are 366 x 7 = 2,562 hard puzzles. A hard puzzle date picked on the calendar needs a weekday as well, so the date picker has a weekday row.
_Avoid_: Hard date

**Board**:
The grid of labelled cells on which pieces are placed. The mode decides the labels: days, months and weekdays. Some grid cells are unusable.

**Date cells**:
The cells that name the current puzzle. The pieces must leave exactly these cells uncovered: the day in the Easy mode, the month and the day in the Normal mode, and the weekday as well in the Hard mode.
_Avoid_: Highlighted cells

**Piece**:
One of the fixed set of shapes the player places on the board. A piece can be rotated and flipped.

**Placement**:
A piece lying on the board at a position and orientation. The order in which pieces were placed is kept.

**Solved**:
A state of the board in which the pieces cover every usable cell except the date cells. Hint pieces count towards it.
_Avoid_: Completed, finished

**Solution**:
An arrangement of all pieces that solves a puzzle. A puzzle has many. The game stores one of them, the **stored solution**, and takes hints and the revealed solution from it.

**Difficulty level**:
A number from 1 to 5 that compares a puzzle with the other puzzles of its mode by the number of solutions. Fewer solutions give a higher level. It is an estimate, and it changes no reward.
_Avoid_: Easy, Hard (the name of a mode)

**Revealed solution**:
The stored solution shown to the player on request. It ends the attempt, and it is never recorded as a solve, so it earns no hint token and counts for no streak.
_Avoid_: Solved by solution button

### Hints

**Hint**:
One piece placed and locked on the board by the game, taken from the stored solution. Hints for a puzzle date come in a fixed order and are numbered from 1 to 7. The first hint on a puzzle date is free.
_Avoid_: Clue, tip

**Hint piece**:
A piece placed on the board by a hint. The player cannot move or undo it.
_Avoid_: Locked piece

**Hint token**:
The currency that pays for hints. A player earns one token for the first solve of each puzzle date and spends one for every hint after the first on a puzzle date. The balance is always derived, never stored.
_Avoid_: Credit, coin

### Progress and standing

**Played date**:
A puzzle date the player has started.

**Solved date**:
A puzzle date the player has solved at least once. Solving it again is a **replay**, which earns no further token.

**Streak**:
In the Normal mode, a run of consecutive solved dates, counted by puzzle date and not by the day the player solved them. Dec 31 is followed by Jan 1, and Feb 28 is followed by Mar 1. The **current streak** is the run that reaches today's or yesterday's date, and the **max streak** is the longest run ever.

**Hard streak**:
In the Hard mode, a run of real days on which the player solved the hard puzzle of that very day. The device date at the solve decides the day (`solvedOn`). A replay of that puzzle adds the day too. The streak shows in the Hard statistics only.

**Year complete**:
The state in which all 366 puzzle dates are solved.

**Hard mode announcement**:
The one-time dialog that tells a player the hard mode exists. It shows from the second visit of a browser on, never in a frame on another site, and never on top of another dialog.

**Hall of Fame**:
The ranking of players by their activity: dates played, dates solved, and how many of each used a hint. Each mode has its own ranking. The 366 badge always means every normal date.

### Players and play

**Player**:
Anyone using the game.

**Logged-in player**:
A player who has signed in. Only logged-in players get hints, the revealed solution, tracked progress, streaks and a place in the Hall of Fame.
_Avoid_: Authenticated user, member

**Saved game**:
The in-progress board that the browser restores when the player returns. A revealed solution is never saved.
_Avoid_: Session (clashes with the login session)

**Layout**:
One of the three page arrangements of the game: desktop, mobile landscape and mobile portrait.
