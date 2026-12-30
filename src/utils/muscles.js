import { exerciseKey } from './workouts';

// In the order they're listed on screen. group is for the push/pull/legs balance.
export const MUSCLES = [
  { key: 'chest', label: 'Chest', group: 'push' },
  { key: 'shoulders', label: 'Shoulders', group: 'push' },
  { key: 'triceps', label: 'Triceps', group: 'push' },
  { key: 'lats', label: 'Lats', group: 'pull' },
  { key: 'upperBack', label: 'Upper back', group: 'pull' },
  { key: 'traps', label: 'Traps', group: 'pull' },
  { key: 'rearDelts', label: 'Rear delts', group: 'pull' },
  { key: 'biceps', label: 'Biceps', group: 'pull' },
  { key: 'forearms', label: 'Forearms', group: 'pull' },
  { key: 'quads', label: 'Quads', group: 'legs' },
  { key: 'hamstrings', label: 'Hamstrings', group: 'legs' },
  { key: 'glutes', label: 'Glutes', group: 'legs' },
  { key: 'calves', label: 'Calves', group: 'legs' },
  { key: 'adductors', label: 'Inner thighs', group: 'legs' },
  { key: 'abs', label: 'Abs', group: 'core' },
  { key: 'obliques', label: 'Obliques', group: 'core' },
  { key: 'lowerBack', label: 'Lower back', group: 'core' },
];

export const GROUPS = [
  { key: 'push', label: 'Push' },
  { key: 'pull', label: 'Pull' },
  { key: 'legs', label: 'Legs' },
  { key: 'core', label: 'Core' },
];

const BY_KEY = Object.fromEntries(MUSCLES.map((m) => [m.key, m]));
export const muscleLabel = (key) => BY_KEY[key].label;
const namesOf = (keys) =>
  keys.map((key, i) => (i ? muscleLabel(key).toLowerCase() : muscleLabel(key)));

// "Chest, helped by triceps, shoulders"
export function describeMuscles({ main, helpers }) {
  const helped =
    helpers.length > 0 ? `, helped by ${namesOf(helpers).join(', ').toLowerCase()}` : '';
  return namesOf(main).join(', ') + helped;
}
export const muscleGroup = (key) => BY_KEY[key].group;

// [names, main muscles, helpers]. A name matches when all of its words are in the
// exercise, in any order. Checked top to bottom, so specific names have to come
// before the general words inside them ("leg curl" before "curl").
const RULES = [
  ['neck curl, neck extension, neck flexion, neck harness', [], []],

  // Legs
  ['calf, calve, tibialis, toe press, toe raise, heel raise', 'calves', ''],
  ['adductor, adduction, inner thigh, copenhagen', 'adductors', ''],
  ['abductor, abduction, clamshell, fire hydrant, donkey kick', 'glutes', ''],
  ['glute kick back, cable kick back glute, monster walk, band walk', 'glutes', 'hamstrings'],
  ['hip thrust, glute bridge, hip bridge, glute thrust, pull through', 'glutes', 'hamstrings'],
  ['glute ham, nordic', 'hamstrings', 'glutes calves'],
  ['romanian deadlift, stiff deadlift, straight deadlift', 'hamstrings glutes', 'lowerBack'],
  ['single leg deadlift', 'hamstrings glutes', 'lowerBack'],
  ['sumo deadlift', 'glutes hamstrings quads', 'adductors lowerBack traps forearms'],
  ['trap bar deadlift, hex bar deadlift', 'quads glutes', 'hamstrings lowerBack traps forearms'],
  ['deadlift', 'glutes hamstrings lowerBack', 'quads traps forearms'],
  ['rack pull, block pull', 'glutes lowerBack traps', 'hamstrings forearms'],
  ['good morning', 'hamstrings lowerBack', 'glutes'],
  ['swing', 'glutes hamstrings', 'lowerBack shoulders'],
  ['back extension, hyperextension, hyper extension, superman', 'lowerBack', 'glutes hamstrings'],
  ['reverse hyper', 'glutes lowerBack', 'hamstrings'],
  ['leg extension, quad extension, knee extension, sissy', 'quads', ''],
  ['leg curl, hamstring', 'hamstrings', 'calves'],
  ['thruster, squat press', 'quads glutes shoulders', 'triceps'],
  ['split squat, lunge, step up, pistol', 'quads glutes', 'hamstrings adductors'],
  ['sumo squat, plie squat', 'quads glutes', 'adductors'],
  ['hack squat, leg press, wall sit, pendulum, belt squat', 'quads', 'glutes adductors'],
  ['squat', 'quads glutes', 'adductors lowerBack'],
  ['quad', 'quads', ''],
  ['glute', 'glutes', 'hamstrings'],

  // Core
  [
    'oblique, side bend, russian twist, side plank, wood chop, pallof, windshield wiper',
    'obliques',
    'abs',
  ],
  ['torso rotation, trunk rotation, landmine rotation, twist', 'obliques', 'abs'],
  ['bird dog', 'abs lowerBack', 'glutes'],
  [
    'crunch, sit up, curl up, plank, leg raise, knee raise, hollow, ab, roll out, toe bar, v up',
    'abs',
    'obliques',
  ],
  ['dead bug, mountain climber, flutter kick, dragon flag, l sit, core', 'abs', 'obliques'],

  // Shoulders and traps
  [
    'rear delt, reverse fly, reverse flye, reverse pec, reverse deck, rear fly, face pull',
    'rearDelts',
    'upperBack traps',
  ],
  ['bent lateral raise, bent fly, bent flye, rear raise', 'rearDelts', 'upperBack traps'],
  ['external rotation, internal rotation, rotator cuff', 'rearDelts', ''],
  ['upright row, high pull', 'shoulders traps', 'biceps'],
  ['shrug', 'traps', 'forearms'],
  ['farmer, carry, suitcase', 'forearms traps', 'abs'],
  ['clean press, clean jerk', 'shoulders glutes traps', 'quads hamstrings triceps'],
  ['clean, snatch', 'glutes traps', 'quads hamstrings shoulders'],
  ['jerk, push press', 'shoulders', 'triceps quads'],
  ['turkish, get up', 'shoulders abs', 'glutes'],
  [
    'lateral raise, side raise, front raise, lat raise, shoulder raise, delt raise, y raise',
    'shoulders',
    '',
  ],

  // Arms
  ['close grip bench, close grip press, close grip push up', 'triceps chest', 'shoulders'],
  ['bench dip, tricep dip', 'triceps', 'chest shoulders'],
  [
    'tricep, skull crusher, push down, french press, jm press, tate press, kick back',
    'triceps',
    '',
  ],
  ['overhead extension', 'triceps', ''],
  ['wrist, forearm, gripper, grip strength, grip trainer, dead hang, reverse curl', 'forearms', ''],
  ['hammer curl', 'biceps forearms', ''],
  ['curl, bicep', 'biceps', 'forearms'],

  // Back
  ['row', 'lats upperBack', 'biceps rearDelts'],
  ['straight arm pull down, pull over', 'lats', 'chest triceps'],
  ['chin up', 'lats biceps', 'upperBack forearms'],
  ['pull up, pull down, muscle up, lat', 'lats', 'biceps upperBack'],
  ['scapular, scap, upper back', 'upperBack', 'traps'],
  ['trap', 'traps', ''],

  // Pressing
  ['chest press', 'chest', 'triceps shoulders'],
  [
    'overhead press, shoulder press, military, arnold, landmine press, pike push up, handstand',
    'shoulders',
    'triceps',
  ],
  ['z press, strict press, log press, neck press', 'shoulders', 'triceps'],
  ['seated dumbbell press, seated barbell press, standing press', 'shoulders', 'triceps'],
  ['push up', 'chest', 'triceps shoulders abs'],
  ['dip', 'chest triceps', 'shoulders'],
  ['fly, flye, pec, crossover, cross over', 'chest', 'shoulders'],
  [
    'bench, chest, incline press, decline press, floor press, dumbbell press, barbell press',
    'chest',
    'triceps shoulders',
  ],
  ['shoulder, delt', 'shoulders', ''],
  ['back', 'lats upperBack', ''],
].map(([names, main, helpers]) => ({
  names: names.split(', ').map((name) => name.split(' ')),
  main: main.length ? main.split(' ') : [],
  helpers: helpers.length ? helpers.split(' ') : [],
}));

const ABBREVIATIONS = {
  db: 'dumbbell',
  dbs: 'dumbbell',
  bb: 'barbell',
  kb: 'kettlebell',
  sl: 'single leg',
  rdl: 'romanian deadlift',
  rdls: 'romanian deadlift',
  sldl: 'stiff deadlift',
  dl: 'deadlift',
  ohp: 'overhead press',
  cgbp: 'close grip bench press',
  bss: 'split squat',
  ghr: 'glute ham raise',
  bulgarian: 'bulgarian split squat',
  bulgarians: 'bulgarian split squat',
  hypers: 'back extension',
  flies: 'fly',
  abs: 'ab',
  biceps: 'bicep',
  triceps: 'tricep',
  ups: 'up',
};

// "pullups" and "pull-ups" and "pull ups" should all be the same words
const COMPOUND =
  /^(pull|push|sit|chin|step|roll|kick|skull|wood|muscle|cross|curl|dead|bench|leg|chest)(up|down|over|out|back|crusher|chop|through|lift|hang|bug|press|curl)(?:s|es|per|pers)?$/;

const KNOWN_WORDS = new Set(RULES.flatMap((rule) => rule.names.flat()));
// Real words one letter away from a known one
const NOT_TYPOS = new Set(['branch', 'stead', 'reserve', 'bridges', 'plate', 'wrists', 'clear']);

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  let before = [];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + swap);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        next[j] = Math.min(next[j], before[j - 2] + 1);
      }
    }
    before = row;
    row = next;
  }
  return row[b.length];
}

// Fixes a typo in a longer word. Short ones have too many near neighbors to guess.
function correct(word) {
  if (KNOWN_WORDS.has(word) || word.length < 5 || NOT_TYPOS.has(word)) return word;
  const allowed = word.length >= 8 ? 2 : 1;
  let best = word;
  let bestDistance = allowed + 1;
  KNOWN_WORDS.forEach((known) => {
    if (known.length < 5 || known[0] !== word[0]) return;
    const distance = editDistance(word, known);
    if (distance < bestDistance) {
      best = known;
      bestDistance = distance;
    }
  });
  return best;
}

function toWords(name) {
  return name
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z]+/g, ' ')
    .trim()
    .split(' ')
    .flatMap((word) => (ABBREVIATIONS[word] || word).split(' '))
    .flatMap((word) => {
      if (word === 'deadlift' || word === 'deadlifts') return ['deadlift'];
      const parts = word.match(COMPOUND);
      return parts ? [parts[1], parts[2]] : [word];
    })
    .map((word) => (/[^s]s$/.test(word) && word.length > 3 ? word.slice(0, -1) : word))
    .map(correct)
    .join(' ')
    .replace(/\bdead lift\b/g, 'deadlift')
    .split(' ');
}

function guessMuscles(name) {
  const words = new Set(toWords(name));
  const rule = RULES.find(({ names }) => names.some((n) => n.every((word) => words.has(word))));
  return rule?.main.length ? { main: rule.main, helpers: rule.helpers } : null;
}

const guesses = new Map();

// { main, helpers } for an exercise, or null if the name doesn't say. fixes is
// settings.exerciseMuscles, where the user corrected one.
export function musclesFor(name, fixes = {}) {
  const key = exerciseKey(name);
  if (fixes[key]) return fixes[key];
  if (!guesses.has(key)) guesses.set(key, guessMuscles(key));
  return guesses.get(key);
}
