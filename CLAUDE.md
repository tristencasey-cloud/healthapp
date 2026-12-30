# HealthApp

Personal health and fitness PWA built with React + Vite. Designed to feel like a native iPhone app when installed via Safari's "Add to Home Screen." Single-user, no backend, all data stored on-device, but will most likely implement backend and database later.


## Tech Stack

- **Framework**: React 18 with Vite
- **Data**: IndexedDB via `idb` library (persistent data), localStorage (settings/profile)
- **PWA**: `vite-plugin-pwa` handles manifest.json and service worker generation
- **Deployment**: GitHub Actions publishes to GitHub Pages on every push to `main`
- **API**: USDA FoodData Central (personal API key in `src/utils/usda.js`; it ships in the bundle, so it is public) for food search: SR Legacy (basic foods) and Branded (packaged)
- **Styling**: Plain CSS with CSS variables, five themes (four dark, one light), mobile-first
- **Drag and drop**: `@dnd-kit`, only in `LayoutEditor.jsx`. Charts are our own SVG, no chart library

## Project Structure

```
healthapp/
├── public/                   # PWA icons (180, 192, 512)
├── .github/workflows/
│   └── deploy.yml            # Lints, builds and publishes when main changes
├── src/
│   ├── components/
│   │   ├── cards/            # One component per card on Overview and Progress
│   │   │   ├── progressCards.js  # The list of Progress cards, in default order
│   │   │   ├── overviewCards.jsx # Overview's cards and their list
│   │   │   ├── fitnessCards.jsx, dietCards.jsx, BodyMapCard, TrophiesCard
│   │   │   └── HalfCard.jsx, YearCard.jsx  # Shared by several cards
│   │   ├── charts/           # LineChart, BarChart, MiniBars, ShareBars, YearCalendar, Sparkline
│   │   ├── settings/         # Customize and Data tabs, accent picker, profile photo
│   │   ├── BodyMap.jsx       # Front and back figure, colors per muscle
│   │   ├── bodyShapes.js     # The figure's shapes (MIT, credit in the file)
│   │   ├── BottomNav.jsx     # Three or four tabs
│   │   ├── Card.jsx          # Frame every card shares
│   │   ├── CardGrid.jsx      # Lays out a page's cards from the saved layout
│   │   ├── LogWeight.jsx     # Today's weigh-in, on the Overview weight card
│   │   ├── LayoutEditor.jsx  # Edit mode: reorder, resize, add, remove, reset
│   │   ├── MuscleEditor.jsx  # Fix which muscles an exercise trains
│   │   ├── PasteMeal.jsx     # Paste, review and log a meal estimate copied from Claude
│   │   ├── ProgressBar.jsx   # Progress bar; clampAtGoal stops it turning red past the goal
│   │   ├── SaveMeal.jsx      # Pick foods from the day's log and save them as a meal
│   │   ├── StrengthChart.jsx # One-rep max over time with PRs marked
│   │   ├── Toast.jsx         # showToast(message, type), showUndo(message, onUndo) + ToastContainer
│   │   └── WeekCard.jsx      # Last 7 days summary on Overview
│   ├── pages/
│   │   ├── Overview.jsx      # Today, as a card grid
│   │   ├── Fitness.jsx       # Lifts, cardio, timer, templates
│   │   ├── Diet.jsx          # Food logging, search, library, water
│   │   ├── Progress.jsx      # Fitness and Diet progress cards
│   │   ├── MusclePage.jsx    # One muscle: sets per week, target, exercises
│   │   ├── ExercisePage.jsx  # One exercise: max, goal, rep bests, history
│   │   ├── CardPage.jsx      # Full version of a half-width card
│   │   ├── Profile.jsx       # Settings: profile, goals, body, customize, data
│   │   ├── Welcome.jsx       # First open on a new install: diet, fitness or both
│   │   └── Changelog.jsx     # "What's New" screen (tap the version in the header)
│   ├── utils/
│   │   ├── backup.js         # Parses backup files and repairs broken v0.9.0-0.9.3 ones
│   │   ├── changelog.js      # Release notes; the first entry sets the app version
│   │   ├── energy.js         # Weight trend and real calorie burn
│   │   ├── goals.js          # Auto goals from the profile and latest weigh-ins
│   │   ├── features.js       # What's turned on: focus, tabs, sections, nutrients, cards
│   │   ├── format.js         # Number and relative date text
│   │   ├── helpers.js        # Dates, durations, image compression
│   │   ├── layout.js         # Reads and saves card layouts
│   │   ├── mealPaste.js      # Parses a pasted meal; holds the Claude Project instructions
│   │   ├── muscles.js        # Exercise name to muscles
│   │   ├── ranges.js         # 4 weeks / 3 months / 1 year / all, and chart bins
│   │   ├── splits.js         # SPLITS constant
│   │   ├── stats.js          # Daily totals, averages, streaks and the 7 day summary
│   │   ├── strength.js       # One-rep max, PRs, goal dates, sets per muscle, recovery
│   │   ├── tdee.js           # Mifflin-St Jeor TDEE and auto goals
│   │   ├── theme.js          # Applies the theme and works out readable accent colors
│   │   ├── trophies.js       # Milestones
│   │   ├── usda.js           # USDA search and serving sizes
│   │   └── workouts.js       # Max weight, volume, last sets, exercise matching
│   ├── db.js                 # IndexedDB setup and all CRUD operations
│   ├── storage.js            # localStorage helpers and default settings
│   ├── settings.jsx          # useSettings(): settings shared across the app
│   ├── useHistory.js         # Loads every log once for the Progress and Overview cards
│   ├── App.jsx               # App shell: tabs, open pages, header, swipe navigation
│   ├── App.css               # All styles; themes at the top
│   └── main.jsx              # React entry point
├── index.html
├── vite.config.js
├── package.json
└── CLAUDE.md
```

## Data Architecture

### IndexedDB (via `idb`)

Seven object stores in a database called `healthapp` (current `DB_VERSION = 4`):

- **workoutLogs** (keyPath: `date` as YYYY-MM-DD)
  - `date`: string
  - `lifts`: array of `{ exercise, setData: [{ reps, weight, isWarmup? }] }`. Logs from before v0.8.5 use flat `{ exercise, sets, reps, weight }`, so handle both (see `utils/workouts.js`)
  - `startedAt`, `endedAt` (ISO strings), `durationMinutes`: session timer
  - `cardio`: array of `{ type, duration, distance?, calories? }`
  - `splitDay`: string | undefined — optional tag for the workout split day (e.g. `'Push'`, `'Rest'`)

- **foodLogs** (keyPath: auto-increment `id`, indexed by `date`)
  - `date`: string (YYYY-MM-DD)
  - `name`, `calories`, `protein`, `carbs`, `fat`: number
  - `source`: "api" | "manual" | "library" | "claude" | "meal"

- **foodLibrary** (keyPath: auto-increment `id`, indexed by `name`)
  - `name`, `calories`, `protein`, `carbs`, `fat`: number
  - `createdDate`: ISO string

- **bodyStats** (keyPath: `date` as YYYY-MM-DD)
  - `date`: string
  - `weight`: number (lbs)
  - `photo`: string (compressed base64 JPEG)
  - Weight and photo share one record per day, so deleting one must keep the other

- **waterLogs** (keyPath: `date` as YYYY-MM-DD) — added in DB_VERSION 2
  - `date`: string
  - `oz`: number (running daily total in ounces)

- **workoutTemplates** (keyPath: auto-increment `id`) — added in DB_VERSION 3
  - `name`: string
  - `exercises`: same shape as `lifts`
  - `createdDate`: ISO string

- **savedMeals** (keyPath: auto-increment `id`), added in DB_VERSION 4
  - `name`: string
  - `foods`: array of `{ name, calories, protein, carbs, fat }`
  - `createdDate`: ISO string

### localStorage

- `userProfile`: `{ age, sex, heightFt, heightIn, weight, activityLevel }`
- `userGoals`: `{ calories, protein, carbs, fat, workoutsPerWeek, waterGoal, mode, weightGoal }`
- `appSettings` (defaults in `storage.js`; read and change it with `useSettings()`):
  - `theme`: `'charcoal' | 'black' | 'midnight' | 'forest' | 'light'`. Older installs have `'dark'`, which counts as charcoal
  - `accentColor`: hex string. `split`: `'none' | 'ppl' | 'upper_lower' | 'bro'`
  - `focus`: `'both' | 'fitness' | 'diet'`
  - `tabOrder`, `startTab`, `progressArea` (which half of Progress was open last)
  - `hiddenSections`, `hiddenNutrients`: keys that are turned off
  - `layouts`: `{ overview, 'progress-fitness', 'progress-diet' }`, each `{ cards: [{ id, size }], hidden: [id] }`
  - `exerciseMuscles`, `setTargets`, `liftGoals`: muscle fixes, weekly set targets and goal maxes
- `profilePhoto`, `lastExportDate`, `lastSeenVersion`, `workoutTimerStart` (`{ date, startedAt }` while a workout is running)

## DB Functions (`src/db.js`)

Key functions beyond basic CRUD:
- `getAllFoodLogs()` — all food logs across all dates (used for recent foods)
- `deleteBodyStat(date)` — delete a body weight entry by date key
- `getFoodLogsByDate(date)` — food logs for a specific date
- `getAllFoodLibrary()` — all saved library items
- `getAllBodyStats()` — all body stat entries
- `getWaterLog(date)` — get water log for a specific date (`{ date, oz }`)
- `addWaterOz(date, oz)` — add (or subtract) in one transaction, returns the new total
- `importAllData(data)` — replace everything in one transaction; rolls back if any row fails; `null` leaves a store alone
- `getAllWorkoutLogs()` — all workout logs across all dates (used by `useHistory`)
- `getAllExerciseNames()` — unique exercise names from all workout logs, sorted (used for autocomplete)
- `getAllCardioTypes()` — unique cardio type strings from all workout logs, sorted (used for autocomplete)
- `getExerciseHistory(name)` — returns `[{ date, lifts }]` sorted newest first for a given exercise name
- `getAllTemplates()` — all saved workout templates
- `saveTemplate(template)` — add new template (omit `id`) or update existing (include `id`)
- `deleteTemplate(id)` — delete a template by id
- `addFoodLogs(entries, meal?)` — log several foods in one transaction, and save them as a meal if one is passed
- `getAllMeals()` / `saveMeal({ name, foods })` / `deleteMeal(id)` — saved meals
- `updateFoodLog(entry)` — update an existing food log entry in-place via `db.put` (entry must include `id`)

## Navigation

Overview, Fitness, Diet and Progress in the bottom nav. Fitness or Diet is missing when `focus` is set to the other one. The user picks the order and the start tab (`visibleTabs()` in `features.js`).

Settings, the changelog, and the muscle, exercise and card pages open on top of the tab as a stack in `App.jsx` (`onOpen({ type, ...props })`, `onClose()`). The tab stays mounted underneath and going back restores the scroll position.

## Turning Things Off

- `utils/features.js` decides what shows: `usesArea(settings, 'diet')`, `showsSection(settings, 'water')`, `shownNutrients(settings)`. Ask these, don't read `focus` directly
- Hiding never deletes or stops saving. A hidden macro is still written with each food
- Anything new needs to work with one part turned off

## Cards (Overview and Progress)

- A card is an entry in a list: `{ id, title, about, area, Component }`, plus `size: 'half'`, `fullOnly`, `optional` (starts under "Add cards"), `optionalIn`, `section` and `needsMacros`
- Every card gets `{ history, goals, range, size, onOpen }` and draws its own half version when `size === 'half'`. Tapping a half card on Progress opens the full one (`opens`)
- Never rename an `id`, saved layouts use them. New cards show up at the end for people with a saved layout
- `saveableLayout` keeps cards that are hidden right now in their place. A half card with nothing beside it stretches

## Conventions

- All dates stored and compared as YYYY-MM-DD strings
- Always use `localDateStr()` from `helpers.js` for dates. Never `toISOString().split('T')[0]`, which is UTC and rolls over at 6 or 7pm in Texas
- Weight always in lbs (no unit toggle yet)
- Nutrition values are per 100g from USDA API; serving size is applied as `(qty × measure.grams) / 100` multiplier
- Progress photos compressed to max 400px and JPEG quality 0.6 before storage
- Inputs that take decimals keep raw text in state and parse on save. Parsing on every keystroke eats the decimal point
- No router library; tab switching via state in App.jsx
- All DB operations are async and imported from `src/db.js`
- All localStorage reads/writes go through `src/storage.js`
- **Number inputs that pre-fill with a value use `type="text" inputMode="numeric"`** instead of `type="number"` to allow the field to be fully cleared on iOS Safari (which blocks deletion of the last digit on `type="number"`). Non-digit chars stripped in `onChange`. Display `0` as `''` so the field appears blank when value is zero.
- Native spinner buttons hidden globally via CSS (`-webkit-appearance: none`). Use `-webkit-text-fill-color` alongside `color` for input text visibility in WebKit.

## CSS Conventions (`src/App.css`)

- Themes are the `[data-theme]` blocks at the top. Use the variables, never a fixed color. Colors with some transparency are `color-mix(in srgb, var(--x) 12%, transparent)`
- `--accent` is for fills and lines, `--accent-ink` for text, `--accent-text` for text on an accent fill. `theme.js` adjusts them so any accent is readable on any theme (4.5:1 for text, 3:1 for fills)
- In charts, text is never in a series color. `--up` and `--down` are blue and orange so they work for color blind people
- `.app-header` is sticky with a solid background. iOS 26+ blurs content that scrolls behind the clock in installed apps, so nothing should. Don't put `overflow` on `body`, it breaks the sticky header
- The status bar style in `index.html` is `default`. iOS only reads it when the app is added to the home screen, so installs from before v0.9.6 still draw behind the clock (`--safe-top` handles both). Those have white clock text, so the light theme keeps a dark strip there
- `--nav-height: 62px` — bottom nav height (excluding safe-area inset)
- `.form-card` — uses `border: 1px solid var(--border-light)` (same as other cards; do NOT use dashed)
- `.edit-field` + `.edit-field-label` — labeled wrapper pattern for edit inputs: flex column with a 10px uppercase label above the input. Used in lift edit and food log edit.
- `.macro-edit-grid` — 2×2 grid (2 columns) for laying out 4 macro edit fields
- `.lift-edit-row` — flex row for edit fields; targets both direct `input` children and `input` inside `.edit-field`
- `.exercise-history-panel` / `.exercise-history-row` — expanded session history inside progress exercise cards
- `.food-edit-panel` — inline edit container inside a food log item

## Diet Page (`src/pages/Diet.jsx`)

### Search
- `searchFoods(query, type)`: `'basic'` is SR Legacy (Foundation returns 404 on individual endpoint), `'packaged'` is Branded
- Basic search endpoint: `GET /fdc/v1/foods/search?dataType=SR%20Legacy&...`
- Results are re-ranked client-side: terms matching the main food name (before the first comma) are weighted 2× vs terms anywhere in the description; shorter descriptions preferred
- 8-second timeout via `AbortController`; retries once unless it was a rate limit or bad key
- Handle `data.error.code === 'OVER_RATE_LIMIT'` from API response body (returns 200 with error object, not a non-2xx status)

### Packaged Search
- Every word is sent as required (`+quest +bar`). Without that USDA returns anything matching one word. `requireAllWords=true` isn't the same: it misses words split between the name and the brand. If nothing matches, it retries without the `+`
- The serving comes from the search result (`servingSize`, `servingSizeUnit`, `householdServingFullText`), so there's no second request. Units are messy: `GRM`, `MLT`, `ONZ`, `OZA`, and `MG` really means grams
- Values are per 100g or 100ml and stay unrounded until they're scaled to a serving
- Entries with missing calories or more than 910 per 100g are dropped, and repeat listings are merged (`productKey`)

### Serving Units
- On basic food selection, fetches `GET /fdc/v1/food/{fdcId}` to get `foodPortions`
- `foodPortions` structure: `{ amount, modifier, gramWeight }` — label is `"${amount} ${modifier}"` (e.g. "1 large", "1 cup")
- Always appends `{ label: 'g', grams: 1 }` as final fallback option
- Serving multiplier: `(servingQty × selectedMeasure.grams) / 100`

### Search Tab UX
- Recently logged foods (last 6 unique by name, sorted by most recent date) shown as tappable chips above the search bar
- × clear button appears in search bar when query is non-empty
- "Log & Save" is the primary action; "Just Log" is secondary (skips library save)
- The library stores the serving that was picked, with it in the name ("Egg, Whole (2 × 1 large)"). Items saved before v0.9.4 hold per-100g values
- Duplicate detection: checks `library` state before saving to library; shows an "Already in library" toast if duplicate
- Scroll on results list blurs the search input (keyboard dismiss on mobile)

### Paste from Claude
- Button on the Log tab. The user sends a food photo to a Claude Project (covered by their Pro plan, no API key), copies the answer and pastes it here
- `CLAUDE_INSTRUCTIONS` in `mealPaste.js` sets the format: `Food (portion) | 000 cal | 00 P | 00 C | 00 F`. `parseMeal` also reads tables and plain "280 cal, 52g protein" lines. Change the two together
- Reads the clipboard on tap; if iOS blocks it or nothing parses, a text box opens instead
- Nothing is logged until it's reviewed. Rows that can't be read are listed, not dropped
- `addFoodLogs(entries, meal)` saves it all in one transaction. "Save as a meal too" passes the meal

### Saved Meals
- "Save as meal" on the Log tab saves checked foods from that day. Saved meals sit at the top of the Library tab
- Tapping one logs each food separately on the day on screen. Names must be unique

### Food Log Inline Edit
- Tapping a logged food item's content area toggles an inline edit form below it
- State: `editingFoodId` (number | null), `editFoodData` ({ name, calories, protein, carbs, fat })
- Edit form: Name field (full width) + 2×2 macro grid (Calories / Protein / Carbs / Fat), each with a labeled `.edit-field` wrapper
- Save calls `updateFoodLog({ ...food, ...editFoodData })` then reloads foods — all totals update immediately
- Removing a food while it's being edited clears edit state

## Water Tab (`src/pages/Diet.jsx` — `view === 'water'`)

- 5th tab in the Diet tab-row; tab-row gets `.diet-tabs` class to tighten padding to `9px 6px` on mobile
- **Tracking:** Running daily total (oz) — no per-drink history, no individual delete
- **Goal:** Stored as `goals.waterGoal` (default 64 oz) in localStorage; editable inline at the top of the tab using `type="text" inputMode="numeric"` (iOS zero-deletion safe)
- **Quick-add buttons:** +8 / +12 / +16 / +20 oz, rendered as `.water-quick-btn` grid (4 columns)
- **Custom amount:** Number input + "Add" (primary) and "Remove" (secondary) buttons — both clamp total at 0
- **Goal-met state:** Card gets green glow + "Goal hit!" badge when `waterOz >= goals.waterGoal`
- **Water color:** `#4ab8d8` (used for progress bar fill and quick-add button text)
- **Overview card:** Water progress bar appears on the dashboard (between Macros and Workout cards), using `getWaterLog(today)` loaded in `loadData()`

## Fitness Page (`src/pages/Fitness.jsx`)

Two tabs: **Lifts** and **Cardio**. Charts and history live on the Progress page.

### Split Day Row
- Shown below the tab bar when `settings.split !== 'none'`
- The `SPLITS` constant (`src/utils/splits.js`) maps split key → `{ label, days[] }`:
  - `none`: no split
  - `ppl`: Push / Pull / Legs
  - `upper_lower`: Upper / Lower
  - `bro`: Chest / Back / Shoulders / Arms / Legs
- Each split day renders as a pill button (`.split-day-btn`); active day highlighted with accent color
- A "Rest" button always appended at the end; active rest highlighted green (`.split-day-btn.rest.active`)
- Tapping an already-active day clears it (toggles off)
- Selection saved to `workoutLog.splitDay` in IndexedDB
- When `splitDay === 'Rest'` and no lifts logged: shows `.rest-day-banner` instead of empty state

### Saving
- Every edit to the day on screen goes through `updateWorkout(changes)`. It refuses to save until that date has loaded, so one day can't overwrite another

### Session Timer
- `workoutTimerStart` in localStorage holds the running session; elapsed time always comes from `startedAt`, never from counting ticks
- The running timer shows on its own date and on today, so it stays visible past midnight

### Sets
- "Edit Sets" opens a modal (portal to `document.body`) for per-set reps/weight, warmup sets, add/remove. "Done" saves, tapping outside discards
- Warmup sets don't count toward max weight, PRs or volume

### Adding and Removing
- A blank weight means bodyweight (saved as 0), unless that exercise had weight last time
- The form says which muscles the name matches. A logged lift's name opens its exercise page
- Removing a lift, cardio, template or food offers Undo, which goes away when the page does
- Show sets with `describeSets()`: "135 lbs × 8, 8, 6"

### Exercise Names
- Compare with `exerciseKey(name)` (trimmed, lowercase). New lifts reuse the existing spelling

### Templates
- Template tiles show when no lifts are logged; once lifts exist they sit behind the "Templates" button
- Tapping one opens a checklist of exercises to add. Checks are keyed by position
- Each exercise starts with the sets from the last session before the day on screen (`lastSets`), or the template's own sets if it's never been logged
- "Use these sets" on the Add Exercise hint adds last time's sets and opens the set editor
- "Save as Template" saves today's lifts

## Progress Page (`src/pages/Progress.jsx`)

- Fitness and Diet cards, with a switch between them when `focus` is `'both'`
- The numbers are estimates and the cards say so. Don't show one without enough data behind it

### Muscles
- `musclesFor(name, fixes)` guesses from the exercise name: rules are checked in order and common typos are handled. Fixes from the exercise page win (`exerciseMuscles`)
- Main muscles count as a full set, helpers as half. Warmups don't count
- "Sets" is the last 7 days against a target (10 unless changed). "Recovery" goes by time and number of sets

### Strength
- One-rep max is Epley, from sets of 12 reps or fewer. PRs are new bests for that estimate
- Goal dates come from a straight line through recent sessions, and only show when it's going up

### Real Burn (`energy.js`)
- Average calories eaten over the last 4 weeks, minus what the weight trend gained or lost at 3,500 calories a pound
- Needs 20 logged days and 6 weigh-ins over 18 days. Days that look half logged and today are left out

## Overview Page (`src/pages/Overview.jsx`)

### Streak Logic
- Counts consecutive days with lifts or cardio. Food doesn't count
- A day tagged Rest keeps the streak going, but two in a row ends it
- If nothing is logged today yet, counting starts from yesterday

### Last 7 Days
- `weekSummary()` in `stats.js`: the last 7 full days next to the 7 before. Today is left out because it isn't over
- Averages skip days with no food logged. The Consistency card is separate and counts the calendar week from Sunday
- Tapping the card opens Progress. Goal lines there are the current goal, since old goals aren't stored

### Goal Colors
- `hitGoal(key, total, goal)` in `stats.js`: within 10%, or anything over for protein. Bars turn red past 10% over, never for protein, water or workouts (`clampAtGoal`)

### Weight Trend
- Shows the latest weigh-in no matter how old; the chart covers the last 30 days

## Profile Page (`src/pages/Profile.jsx`)

### Goals Section
- Auto mode uses the latest weight trend, or the starting weight before any weigh-ins (`utils/goals.js`). Call `refreshAutoGoals()` after a weigh-in changes
- Auto mode follows the profile: TDEE, minus 500 for "Lose Weight" or plus 300 for "Gain Weight" (`calculateAutoGoals`)
- Hidden macros don't show here
- All goal number inputs (calories, protein, carbs, fat, workoutsPerWeek) use `type="text" inputMode="numeric"` — iOS zero-deletion safe
- Workout Split `<select>` below Workouts Per Week — saves to `appSettings.split` via `saveSettings()`
- Changing the split type here controls which pill buttons appear on the Fitness page

### Customize Tab (`components/settings/CustomizeSettings.jsx`)
- What you track, theme, accent color, tab order, start page, sections and nutrients
- `applyTheme` in `theme.js` sets the theme and accent before first render

### Data Tab
- Export/import: one JSON file with all seven stores plus profile, goals, settings and profile photo. Backups from before v0.9.6 have no `savedMeals`, so importing one leaves saved meals alone
- Imported settings go on top of the current ones, so an older backup doesn't reset layouts or the theme

### Body Weight Log
- Date picker (defaults to today via `localDateStr()`, capped at today via `max` attribute)
- Weight input styled with `.weight-input` class — 20px bold, centered
- `.weight-input-row .btn-primary { width: auto }` overrides the global `btn-primary` width: 100% that would otherwise collapse the input
- Weight history: shows last 5 entries by default; "Show all (N)" / "Show less" toggle appears when there are more than 5 entries. State: `showAllWeights` (boolean).
- Weight history items have delete buttons (calls `deleteStatField(date, 'weight')`, which keeps that day's photo)

## Development

```bash
npm install
npm start       # dev server at localhost:5173 (or 5174 if 5173 is in use)
npm run build   # production build to dist/
npm run lint    # eslint
```

## Deployment Notes

- Anything pushed to `main` goes live through `.github/workflows/deploy.yml`. Keep unfinished work on a branch
- The repo's Settings → Pages → Source has to be "GitHub Actions". The old `gh-pages` branch isn't used anymore
- v0.8.5 through v0.9.3 were deployed by hand without pushing the source, and it had to be recovered from the bundle. Don't bring back a manual deploy
- For a release, add an entry with the version and date to the top of `src/utils/changelog.js` and match the version in `package.json`. The header label (`v0.9.4-12.23`) comes from that entry

- `base` in vite.config.js is set to `/healthapp/` — change this to match your GitHub repo name
- PWA manifest start_url and scope also reference this base path
- After deploy, visit `https://<username>.github.io/healthapp/` in Safari, tap Share → Add to Home Screen

## Known Limitations / Future Work

- No unit toggle (metric vs imperial)
- Exercise autocomplete is basic substring matching
- Swiping changes tabs, not dates. Put `data-no-swipe` on anything that's dragged sideways
- Progress photo storage uses base64 in IndexedDB which can get heavy over time
- Packaged food data comes from USDA label submissions, so some entries are old or wrong
- Gram presets (100g, 150g, 200g, 1oz quick-fill buttons) not yet implemented on the serving input
- Food log edit only supports name + macros; changing the date requires delete + re-add
