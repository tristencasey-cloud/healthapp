# HealthApp

Personal health and fitness PWA built with React + Vite. Designed to feel like a native iPhone app when installed via Safari's "Add to Home Screen." Single-user, no backend, all data stored on-device, but will most likely implement backend and database later.


## Tech Stack

- **Framework**: React 18 with Vite
- **Data**: IndexedDB via `idb` library (persistent data), localStorage (settings/profile)
- **PWA**: `vite-plugin-pwa` handles manifest.json and service worker generation
- **Deployment**: GitHub Actions publishes to GitHub Pages on every push to `main`
- **API**: USDA FoodData Central (personal API key in `src/utils/usda.js`; it ships in the bundle, so it is public) for food search: SR Legacy (basic foods) and Branded (packaged)
- **Styling**: Plain CSS with CSS variables, dark mode only, mobile-first

## Project Structure

```
healthapp/
├── public/                   # PWA icons (180, 192, 512)
├── .github/workflows/
│   └── deploy.yml            # Lints, builds and publishes when main changes
├── src/
│   ├── components/
│   │   ├── BarChart.jsx      # Daily bars with a goal line, tap or drag to pick a day
│   │   ├── BottomNav.jsx     # 3-tab bottom navigation
│   │   ├── icons.jsx         # SVG icon components
│   │   ├── PasteMeal.jsx     # Paste, review and log a meal estimate copied from Claude
│   │   ├── ProgressBar.jsx   # Progress bar; clampAtGoal stops it turning red past the goal
│   │   ├── SaveMeal.jsx      # Pick foods from the day's log and save them as a meal
│   │   ├── Sparkline.jsx     # SVG sparkline chart
│   │   ├── Toast.jsx         # showToast(message, type) + ToastContainer
│   │   └── WeekCard.jsx      # Last 7 days summary on Overview
│   ├── pages/
│   │   ├── Overview.jsx      # Dashboard with daily summary
│   │   ├── Fitness.jsx       # Lifts, cardio, timer, templates, progress
│   │   ├── Diet.jsx          # Food logging, search, library, water
│   │   ├── Profile.jsx       # Settings, goals, body stats, photos, backup
│   │   ├── History.jsx       # Daily calories and macros, opened from the weekly card
│   │   └── Changelog.jsx     # "What's New" screen (tap the version in the header)
│   ├── utils/
│   │   ├── backup.js         # Parses backup files and repairs broken v0.9.0-0.9.3 ones
│   │   ├── changelog.js      # Release notes; the first entry sets the app version
│   │   ├── helpers.js        # Dates, durations, image compression
│   │   ├── mealPaste.js      # Parses a pasted meal; holds the Claude Project instructions
│   │   ├── splits.js         # SPLITS constant
│   │   ├── stats.js          # Daily totals, averages and the 7 day summary
│   │   ├── tdee.js           # Mifflin-St Jeor TDEE and auto goals
│   │   ├── usda.js           # USDA search and serving sizes
│   │   └── workouts.js       # Max weight, volume, last sets, exercise matching, muscle groups
│   ├── db.js                 # IndexedDB setup and all CRUD operations
│   ├── storage.js            # localStorage helpers
│   ├── App.jsx               # App shell: tabs, header, swipe navigation
│   ├── App.css               # All styles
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
- `appSettings`: `{ theme, split, accentColor }` — `split` is `'none' | 'ppl' | 'upper_lower' | 'bro'`; `accentColor` is a hex string (default `'#e8734a'`)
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
- `getAllWorkoutLogs()` — all workout logs across all dates (used for Progress tab)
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

Three main tabs via bottom nav: Overview, Fitness, Diet. Profile/Settings accessed via gear icon in header, renders as a full page overlay.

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

- `.app-header` is sticky with a solid background. iOS 26+ blurs content that scrolls behind the clock in installed apps, so nothing should. Don't put `overflow` on `body`, it breaks the sticky header
- The status bar style in `index.html` is `default`. iOS only reads it when the app is added to the home screen, so installs from before v0.9.6 still draw behind the clock (`--safe-top` handles both)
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

Three tabs: **Lifts**, **Cardio**, **Progress**.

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

### Exercise Names
- Compare with `exerciseKey(name)` (trimmed, lowercase). New lifts reuse the existing spelling

### Templates
- Template tiles show when no lifts are logged; once lifts exist they sit behind the "Templates" button
- Tapping one opens a checklist of exercises to add. Checks are keyed by position
- Each exercise starts with the sets from the last session before the day on screen (`lastSets`), or the template's own sets if it's never been logged
- "Use these sets" on the Add Exercise hint adds last time's sets and opens the set editor
- "Save as Template" saves today's lifts

### Progress Tab
- Built from `getAllWorkoutLogs()` via `buildExerciseMap()` every time the tab opens
- Sort by A–Z / Recent / PR, optional muscle group sections (`getMuscleGroup()`, rules checked in order)
- Tapping a card shows up to 10 recent sessions

## Overview Page (`src/pages/Overview.jsx`)

### Streak Logic
- Counts consecutive days with lifts or cardio. Food doesn't count
- A day tagged Rest keeps the streak going, but two in a row ends it
- If nothing is logged today yet, counting starts from yesterday

### Last 7 Days
- `weekSummary()` in `stats.js`: the last 7 full days next to the 7 before. Today is left out because it isn't over
- Averages skip days with no food logged. The Consistency card is separate and counts the calendar week from Sunday
- Tapping the card opens History (state in `App.jsx`, like Changelog). Its goal line is the current goal, since old goals aren't stored

### Weight Trend
- Shows the latest weigh-in no matter how old; the chart covers the last 30 days

## Profile Page (`src/pages/Profile.jsx`)

### Goals Section
- Auto mode follows the profile: TDEE, minus 500 for "Lose Weight" or plus 300 for "Gain Weight" (`calculateAutoGoals`)
- All goal number inputs (calories, protein, carbs, fat, workoutsPerWeek) use `type="text" inputMode="numeric"` — iOS zero-deletion safe
- Workout Split `<select>` below Workouts Per Week — saves to `appSettings.split` via `saveSettings()`
- Changing the split type here controls which pill buttons appear on the Fitness page

### Customization Tab
- Accent color: presets (`ACCENT_PRESETS`), native color picker, hex input. `applyAccent` in `App.jsx` sets `--accent`, `--accent-soft` and `--accent-glow`, and runs before first render
- Profile photo with crop (`react-easy-crop`)
- Export/import: one JSON file with all seven stores plus profile, goals, settings and profile photo. Backups from before v0.9.6 have no `savedMeals`, so importing one leaves saved meals alone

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
- Swiping changes tabs, not dates
- Progress photo storage uses base64 in IndexedDB which can get heavy over time
- Packaged food data comes from USDA label submissions, so some entries are old or wrong
- Gram presets (100g, 150g, 200g, 1oz quick-fill buttons) not yet implemented on the serving input
- Food log edit only supports name + macros; changing the date requires delete + re-add
