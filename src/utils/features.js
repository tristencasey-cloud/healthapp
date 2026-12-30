import { NUTRIENTS } from './stats';

// What the user chose to use. Turning something off only hides it, the data stays.

export const FOCUS_OPTIONS = [
  { key: 'both', label: 'Both' },
  { key: 'fitness', label: 'Fitness' },
  { key: 'diet', label: 'Diet' },
];

export const TAB_LABELS = {
  overview: 'Overview',
  fitness: 'Fitness',
  diet: 'Diet',
  progress: 'Progress',
};

// area is 'fitness', 'diet', or 'any' for things like body weight
export function usesArea(settings, area) {
  return area === 'any' || settings.focus === 'both' || settings.focus === area;
}

export function visibleTabs(settings) {
  const order = settings.tabOrder.filter((id) => TAB_LABELS[id]);
  const missing = Object.keys(TAB_LABELS).filter((id) => !order.includes(id));
  return [...order, ...missing].filter(
    (id) => (id !== 'fitness' && id !== 'diet') || usesArea(settings, id)
  );
}

// Moves one of the visible tabs. Hidden ones keep their spot.
export function moveTab(settings, id, step) {
  const visible = visibleTabs(settings);
  const from = visible.indexOf(id);
  [visible[from], visible[from + step]] = [visible[from + step], id];
  const queue = [...visible];
  const all = visibleTabs({ ...settings, focus: 'both' });
  return all.map((tab) => (visible.includes(tab) ? queue.shift() : tab));
}

export const SECTIONS = [
  { key: 'cardio', area: 'fitness', label: 'Cardio' },
  { key: 'timer', area: 'fitness', label: 'Workout timer' },
  { key: 'templates', area: 'fitness', label: 'Templates' },
  { key: 'water', area: 'diet', label: 'Water' },
  { key: 'paste', area: 'diet', label: 'Paste from Claude' },
];

export function showsSection(settings, key) {
  const section = SECTIONS.find((s) => s.key === key);
  return usesArea(settings, section.area) && !settings.hiddenSections.includes(key);
}

// Calories plus the macros that aren't hidden
export const shownNutrients = (settings) =>
  NUTRIENTS.filter(({ key }) => !settings.hiddenNutrients.includes(key));

// Cards that fit what the user tracks. Optional ones start out under "Add cards".
export function availableCards(cards, settings) {
  return cards
    .filter(
      (card) =>
        usesArea(settings, card.area) &&
        (!card.section || showsSection(settings, card.section)) &&
        (!card.needsMacros || shownNutrients(settings).length > 1)
    )
    .map((card) => (card.optionalIn === settings.focus ? { ...card, optional: true } : card));
}
