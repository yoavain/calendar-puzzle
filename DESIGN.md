---
name: Calendar Puzzle
description: A daily puzzle played like a real object on a table.
colors:
  walnut: "#5a3825"
  walnut-deep: "#3f2616"
  brass-night: "#dcb47c"
  brass-board: "#e8c48a"
  date-marker-yellow: "#ffeb3b"
  piece-coral: "#E07A5F"
  piece-teal: "#3D9970"
  piece-chocolate: "#6B4423"
  piece-violet: "#8B5CF6"
  piece-rose: "#DB5B80"
  piece-marigold: "#E8AA14"
  piece-olive: "#8DA547"
  piece-royal-blue: "#4169E1"
  solved-green: "#1a7f37"
  solved-green-night: "#238636"
  invalid-red: "#dc3545"
  invalid-red-night: "#ff5252"
  toolbar-slate: "#5b6570"
  toolbar-slate-night: "#adb5bd"
  toolbar-orange: "#b84a00"
  toolbar-orange-night: "#ffa726"
  date-played-violet: "#7c3aed"
  medal-gold: "#FFD700"
  medal-silver: "#C0C0C0"
  medal-bronze: "#CD7F32"
  table-white: "#ffffff"
  table-oak: "#ead9b6"
  table-felt: "#173b30"
  tray-floor: "#d5c8ae"
  tray-floor-night: "#33302e"
  tray-rim: "#b98a55"
  tray-rim-night: "#7c5530"
  board-walnut: "#4d3323"
  board-walnut-edge: "#2f1c11"
  board-tile: "#2a2723"
  board-tile-text: "#f2e0bd"
  brass-edge: "#7d5a2a"
  dialog-paper: "#fbf5e8"
  dialog-paper-night: "#29221d"
  pencil-ink: "#333333"
  toolbar-paper: "#f5f5f5"
  toolbar-paper-night: "#2d2d2d"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Oxygen, Ubuntu, Cantarell, Open Sans, Helvetica Neue, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.35
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Oxygen, Ubuntu, Cantarell, Open Sans, Helvetica Neue, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Oxygen, Ubuntu, Cantarell, Open Sans, Helvetica Neue, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Oxygen, Ubuntu, Cantarell, Open Sans, Helvetica Neue, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Oxygen, Ubuntu, Cantarell, Open Sans, Helvetica Neue, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "4px"
  md: "8px"
  lg: "16px"
  board: "22px"
  pill: "999px"
spacing:
  unit: "8px"
  cell: "50px"
components:
  toolbar-button-info:
    backgroundColor: "{colors.toolbar-slate}"
    textColor: "{colors.table-white}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "32px"
  toolbar-button-action:
    backgroundColor: "{colors.walnut}"
    textColor: "{colors.table-white}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "32px"
  toolbar-button-reset:
    backgroundColor: "{colors.toolbar-orange}"
    textColor: "{colors.table-white}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "32px"
  board:
    backgroundColor: "{colors.board-walnut}"
    rounded: "{rounded.board}"
    padding: "50px"
  board-cell:
    backgroundColor: "{colors.board-tile}"
    textColor: "{colors.board-tile-text}"
    size: "50px"
  board-cell-today:
    backgroundColor: "{colors.date-marker-yellow}"
    size: "50px"
  piece-tray:
    backgroundColor: "{colors.tray-floor}"
    rounded: "{rounded.board}"
    padding: "16px"
  piece-card:
    padding: "8px"
    width: "250px"
    height: "300px"
---

# Design System: Calendar Puzzle

## Overview

**Creative North Star: "The Daily Tabletop"**

Calendar Puzzle is a real puzzle on a table, played once a day. The board and the pieces are the objects in the room, and everything round them is built to set them off: a pale oak table in window light, or a green felt table under a lamp. The mood is calm, tactile, and satisfying: an unhurried ritual where the reward is the feel of a piece landing and the board filling up.

The system is built from two layers. The object layer holds the table, the board, the pieces, the tray, the progress groove and the dialog cards. These are made of wood, cloth and paper, and they have depth. The control layer holds toolbars and buttons, which stay flat and precise. Density stays moderate, because the puzzle should fill the view.

The system rejects the generic admin dashboard: a default component-library look of grey toolbars and bordered cards, with no sense of a game.

**Key Characteristics:**
- The pieces carry most of the colour. The table and the tray are natural materials in quiet tones.
- Toolbar buttons use colour only to show what each button does.
- Today's date is the one loud mark on the board.
- Physical objects have depth, and controls do not.
- Light and dark themes use the same structure, the same board and the same piece colours.

## Colors

The palette is wood, cloth and paper, with saturated pieces, one yellow date marker, and three toolbar colours that each mean one job.

### Primary
- **Walnut and Brass** (`walnut` in light, `brass-night` in dark): Focus rings and primary actions, including the toolbar buttons that act on the puzzle.
- **Board Brass** (`brass-board`, both themes): Focus ring, keyboard cursor, hover and drag-over marks on the board. Walnut does not show on the dark tiles.

### Secondary
- **Date Marker Yellow** (`date-marker-yellow`): Today in the date picker. On the board, the date cells have the yellow tile of the wood tokens (`theme.game.wood`).

### Tertiary
- **The Piece Set** (Coral, Teal, Chocolate, Violet, Rose, Marigold, Olive, Royal Blue, and the Hard mode colours): One fixed colour per piece, identical in both themes. The year mosaic bands through the same colours, lightened slightly.
- **Status** (`solved-green`, `invalid-red`, and their night variants): Success and failed-drop feedback.
- **Medals** (`medal-gold`, `medal-silver`, `medal-bronze`): Rank and hint tokens. These stay the same in both themes.
- **Toolbar Slate** (`toolbar-slate`, night variant `toolbar-slate-night`): Toolbar buttons about the game: Help, Report Bug, Statistics, and Share.
- **Toolbar Orange** (`toolbar-orange`, night variant `toolbar-orange-night`): The Reset button only.
- **Date Played Violet** (`date-played-violet`): The date button when the current date has been started but not solved.

### Neutral
- **Oak and Felt** (`table-oak`, `table-felt`): The page. Light and material layers lie over the base colour (`theme.game.table.surface`).
- **Tray** (`tray-floor`, `tray-rim` and their night variants): The cloth floor and wooden rim of the piece tray.
- **Board** (`board-walnut`, `board-tile`, `board-tile-text`): The walnut plate and its dark tiles, the same in both themes. Dialog title bands use the walnut.
- **Dialog Paper** (`dialog-paper`, `dialog-paper-night`): The body of a dialog.
- **Toolbar Paper** (`toolbar-paper`, `toolbar-paper-night`): The toolbars of the phone layouts and the menus.
- **Pencil Ink** (`pencil-ink`): Primary text in light mode. Dark mode uses white.

### Named Rules
**The Pieces Own the Colour Rule.** Saturated colour belongs to the pieces and the date marker. The one exception is toolbar buttons, which use colour to show their job. Every other surface is a natural material or neutral.

**The Colour Means a Job Rule.** On the toolbar, slate means information about the game, walnut (brass at night) means an action on the puzzle, and orange means Reset. A button with no fill is disabled. The date button is the one exception, because its colour shows the date's status: walnut or brass when not started, violet when started, green when solved. The admin-only Solution button stays green.

**The One Marker Rule.** Date Marker Yellow always means today, and nothing else uses it.

## Typography

**Display Font:** the Calendar Puzzle pixel wordmark, an image asset rather than a typeface. On the desktop it is cut from stained wood: grain, a light from the top and an extruded edge.
**Body Font:** the native system stack, from `-apple-system` to `sans-serif`.

**Character:** The block-built wordmark supplies the personality, and the system stack stays invisible so that it feels native on every device.

### Hierarchy
- **Headline** (600, 1.5rem, 1.35): Major headings. Dialog titles are weight 700, centred, engraved in the walnut band.
- **Title** (600, 1.25rem, 1.5): Section headings inside dialogs and panels.
- **Body** (400, 1rem, 1.5): Help text and dialog content.
- **Label** (500, 0.875rem, 1.5): Buttons and toolbar actions, in sentence case and never uppercase.
- **Caption** (400, 0.75rem, 1.5): Small supporting text.
- **Board labels** (bold, inherits the scaled cell size): Months and days inside board cells.

Font sizes step through `theme.game.fontSize` on a 4px scale around a 16px root. Numbers that update, such as the token balance, use tabular figures.

## Layout

The app has three purpose-built layouts: desktop, mobile portrait, and mobile landscape.

- **Desktop:** A centred column with toolbar, wordmark, progress bar, board, then a 4 x 2 piece tray with a maximum width of 1080px. The whole game is designed at a 1200 x 1264 baseline and scaled by transform to fit the viewport.
- **Mobile portrait:** Toolbar and progress bar on top, the board in the middle, and a one-piece carousel with its controls below.
- **Mobile landscape:** The same parts rearranged around a short viewport.

The board is built on a 50px cell with no gap, and its padding is one cell. Other spacing uses the MUI 8px unit through `theme.spacing()`.

## Elevation & Depth

Depth belongs to things that could be real objects. The board, pieces, tray and dialog cards lift off the table, while toolbars and toolbar buttons stay flat and separate by tone.

### Shadow Vocabulary
- **Board rest** (`0 4px 16px rgba(0,0,0,0.10), 0 1.5px 4px rgba(0,0,0,0.08)`): The board on the table.
- **Piece rest** (`RESTING_PIECE_SHADOW` in `theme/table.ts`): An unplaced piece in the desktop tray, lit from the top left.
- **Piece lifted**: A longer and softer shadow, with a 4px lift, for the piece under the pointer.
- **Tray** (`trayBox` in `theme/table.ts`): A shadow under the rim and an inner shadow on the floor.
- **Dialog card**: A deep shadow over a blurred and darkened table.
- **Poster slab** (stacked 1px offsets from #2a2a2a to #111, plus a deep ambient shadow): The extruded 3D board on the `/poster` route.

### Named Rules
**The Hold It Rule.** Only an object you could touch gets a shadow or bevel. Contained buttons have elevation disabled. The one raised button is the single action of a dialog.

## Shapes

Corners encode what an element is. The board has a deliberately large radius (22px) so it reads as a physical object, and the tray and the poster slab share it. Dialogs use 16px. Buttons, icon buttons, and piece cells use a tight radius (4px). The token and switch shapes use full pills. Piece silhouettes are square-celled polyomino blocks, and their cells have a subtle 135-degree bevel from light to dark.

## Components

### Buttons
- **Character:** Precise and easy to read at a glance. A solid fill says a button can be pressed, and its colour says what it does.
- **Shape:** Tight corners (4px), 32px high in the desktop toolbar, with sentence-case labels.
- **Toolbar groups:** Information, then date, hint and Solution, then moves, with wider gaps between the groups. Undo and Redo join into one pair. A narrow window wraps whole groups to a second row. The date button has the same width in every mode, so a mode switch moves no button.
- **Disabled:** No fill and no border, with faint text only, so a disabled button can never be mistaken for an enabled one.
- **States:** Keyboard focus shows a 2px walnut or brass outline with a 2px offset. Focus ripples are off because they pulse for as long as a button holds focus, while press ripples remain.

### Cards / Containers
- **Piece tray:** A felt floor in a 14px wooden rim. On the phones, the carousel has the same floor and a 10px rim on the side that faces the board.
- **Piece card:** A 250 x 300px slot with no surface of its own, holding one piece and its transform controls.
- **Transform controls:** A dark pill with light icons, the same in both themes. On the phones, four dark round buttons.

### Dialogs
- **Surface:** A card of paper in a 4px walnut frame, with 16px corners and a walnut title band. No elevation overlay.
- **Motion:** The card rises into place over a blurred, darkened table. With reduced motion it only fades.
- **Width:** 444px for a short confirm and the date picker, and 600px for everything else. Year Complete grows to 760px for its mosaic, and narrows on a short window.
- **Actions:** They end on the same edge as the text, 24px in and 24px up, or 16px on a phone. At most one action is solid. Cancel and a dismiss button beside another action use a neutral outline. A button that is the only action is solid walnut. There is no X.
- **Phones:** 16px margins, and buttons at least 44px high on a touch screen.
- **After a solve:** One dialog, titled with the solved date, offers the next unsolved date. If today was solved earlier, a notice does this on load and leaves the board usable.
- **Date picker:** Flat tiles on the board's lines, using the date button's status colours, with today in yellow and a legend. One to five dots in the text colour of the tile show the difficulty: on the day grid in Normal, and on the weekday row in Hard.

### Navigation
- **Desktop:** A single toolbar row, with the theme switch and sign-in on the left and actions on the right.
- **Mobile:** A compact toolbar with undo, redo, and reset, and a drawer behind the menu button for the remaining actions.

### Board
The signature object: a walnut plate with a grid of dark 50px tiles. Today's month and day are yellow tiles. A placed piece is a block of stained wood. A puzzle of the highest difficulty level has a brass inlay round the frame. The inlay is paint only, and it marks nothing else.

### Pieces
Polyomino blocks of stained wood, each with one fixed colour. Motion gives them weight: a placed piece drops the last 12px over 480ms and flashes on contact, and an invalid drop shakes the cells and tints them red. A piece that a hint placed keeps its colour and shows a brass lock on its middle cell.

### Progress Bar
A groove cut in wood above the board. Each placed piece drops a block of its wood into the groove.

### Difficulty Pegs
A small walnut strip with five holes beside the mode switch. Brass pegs fill the holes from the left, one for each level. A press opens a paper legend with the range of solutions of each level in that mode. The solve dialog shows the same strip.

### Win Finale
When the last piece is placed, a brightness wave crosses the board, the room dims round it, a band of golden light passes over it, the date tiles jump and glow, and confetti shaped like the pieces bursts. It plays once, it takes no input, and it is absent with reduced motion.

## Do's and Don'ts

### Do:
- **Do** give saturated colour to the pieces and the date marker, and build trays and dialogs from wood, cloth and paper.
- **Do** use toolbar colour only to show a button's job: slate for information, walnut or brass for actions, orange for Reset.
- **Do** keep shadows and bevels on objects, and keep controls flat.
- **Do** make placing a piece feel physical, through weight and contact. Keep the celebration for the solve.
- **Do** use theme tokens (`theme.game.radius.*`, `theme.spacing()`, `theme.palette.*`) rather than raw values, in sibling `.styled.ts` files.
- **Do** keep each piece's colour identical in both themes.

### Don't:
- **Don't** let the game look like a generic admin dashboard, with grey toolbars and bordered cards and no sense of play.
- **Don't** use Date Marker Yellow for anything except today's cells.
- **Don't** add elevation to buttons or toolbars.
- **Don't** set button labels in uppercase.
