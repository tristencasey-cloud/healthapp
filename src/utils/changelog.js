export const CHANGELOG = [
  {
    version: '0.10.0',
    date: 'Dec 29, 2026',
    changes: [
      'New Progress tab for lifting and diet, with graphs you can drag across for 4 weeks, 3 months, 1 year or everything',
      'Body map: see which muscles you trained this week, which are recovered and which are getting stronger. Tap one for its stats',
      'Every exercise has its own page: estimated one-rep max, PRs, a goal weight and a rough date you could hit it',
      'Add Exercise shows which muscles it will count for. Tap a logged exercise to change them or see its history',
      'Bodyweight exercises no longer need a weight',
      'Log your weight right on Overview',
      'Removed an exercise, cardio, template or food by accident? Tap Undo',
      'Calories count as on target within 10%, and extra protein or workouts no longer turn red',
      'Auto goals follow your latest weigh-ins, not just your starting weight',
      'Weight next to calories, the calories you really burn, goal days, top foods and water history',
      'Year calendars and trophies for training and eating',
      'Choose Diet, Fitness or both. The part you turn off disappears everywhere and keeps its data',
      'Tap Edit on Overview or Progress to reorder, resize, add or remove cards',
      'Five themes, including a light one. Your accent color works on all of them',
      'Pick your tab order and the page the app opens on, and hide sections or macros you do not use',
      'Settings has a Customize tab, and backups moved to their own Data tab',
      'The Progress tab in Fitness and the History screen are now part of Progress',
    ],
  },
  {
    version: '0.9.6',
    date: 'Dec 29, 2026',
    changes: [
      'Save foods as a meal, from your log or a Claude paste, and log it again with one tap in the Library',
      'Search packaged foods by brand, with the serving size from the label',
      'Templates start with the sets and weights from last time, and Add Exercise can reuse them too',
      'Overview has a summary of your last 7 days next to the 7 before',
      'New History screen: calories and macros per day for 7, 30 or 90 days. Tap the summary to open it',
      'Fixed the blur at the top of the screen: the header now stays in place instead of letting the page scroll behind the clock',
    ],
  },
  {
    version: '0.9.5',
    date: 'Dec 29, 2026',
    changes: [
      'Paste from Claude: send Claude a photo of your food, copy the answer, and review the macros before logging them',
    ],
  },
  {
    version: '0.9.4',
    date: 'Dec 23, 2026',
    changes: [
      'Fixed data export: body weight and progress photos were missing, and water logs and templates were saved in the wrong place',
      'Older backups are repaired on import, and a failed import no longer erases your data',
      'Deleting a weigh-in keeps the progress photo from that day',
      'Decimals like 52.5 can be typed when editing sets',
      'Swiping while editing sets no longer switches tabs and loses your changes',
      'Clearing a past session no longer cancels a workout in progress',
      'A workout that runs past midnight stays on screen',
      'Exercises are matched by name even with different capitalization or extra spaces',
      'Warmup sets no longer count toward volume',
      'Streak no longer drops to 0 before you train for the day',
      'Auto goals follow your profile and weight goal',
      'Saving a searched food keeps the serving you picked',
      'Weight Trend shows your latest weigh-in even if it is over a month old',
    ],
  },
  {
    version: '0.9.3',
    date: 'Apr 10, 2026',
    changes: [
      'Cardio tab redesigned with card-based layout and stat chips',
      'Progress tab redesigned with card-based exercise cards showing large PR, trend delta, and expandable session history',
    ],
  },
  {
    version: '0.9.2',
    date: 'Apr 8, 2026',
    changes: [
      'Toast notifications replace inline flash messages throughout the app',
      'Skeleton loader for food search — shimmer cards while USDA API responds',
      'Animated checkboxes in template exercise checklist',
      'Smooth slide-in animation when expanding exercise history and food edit panels',
      'Start Workout button glows with accent color',
      'Split day pills and recent food chips pop when selected',
      'Form cards glow with accent color when an input is focused',
      'Nav bar version number glows when a new version is available',
      'Fixed nav bar animation glitch caused by iOS keyboard interactions',
    ],
  },
  {
    version: '0.9.1',
    date: 'Apr 4, 2026',
    changes: [
      'Fixed data import on iOS — replaced broken system confirm dialog with in-app confirmation panel',
    ],
  },
  {
    version: '0.9.0',
    date: 'Apr 4, 2026',
    changes: [
      'Swipe left/right to navigate between tabs',
      'Custom accent color picker with hex input',
      'Profile photo with crop tool',
      'Export and import data backup',
      'Last backup reminder in settings',
      'Cardio inline edit with Edit / Minimize buttons',
      'Warmup sets in lift editor (excluded from PRs)',
      'Progress tab muscle group grouping and sort controls',
      'Water goal bar no longer turns red when exceeded',
      'Nav bar spacing fixed on iOS browser mode',
      'Changelog viewer (this screen)',
    ],
  },
  {
    version: '0.8.5',
    date: 'Apr 2, 2026',
    changes: [
      'Per-set lift tracking with individual reps and weight',
      'Workout timer with start, end, and manual log',
      'iOS safe-area inset fixes for bottom nav',
      'UTC date rollover bug fixed — uses local date throughout',
      'Workout session time shown on Overview',
    ],
  },
  {
    version: '0.8.0',
    date: 'Mar 31, 2026',
    changes: ['Initial release'],
  },
];

// The newest entry is the current release. The header shows it as
// v<version>-<month>.<day>, like v0.9.3-4.10.
const released = new Date(CHANGELOG[0].date);
export const VERSION = CHANGELOG[0].version;
export const VERSION_LABEL = `v${VERSION}-${released.getMonth() + 1}.${released.getDate()}`;
