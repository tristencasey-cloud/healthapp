const KEYS = {
  PROFILE: 'userProfile',
  GOALS: 'userGoals',
  SETTINGS: 'appSettings',
};

function getJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const DEFAULT_PROFILE = {
  age: null,
  sex: 'male',
  heightFt: null,
  heightIn: null,
  weight: null,
  activityLevel: 'sedentary',
};

export function getProfile() {
  return {
    ...DEFAULT_PROFILE,
    ...getJSON(KEYS.PROFILE, {}),
  };
}

export function saveProfile(profile) {
  setJSON(KEYS.PROFILE, profile);
}

const DEFAULT_GOALS = {
  calories: 2000,
  protein: 150,
  carbs: 200,
  fat: 65,
  workoutsPerWeek: 4,
  waterGoal: 64,
  mode: 'manual',
  weightGoal: 'maintain',
};

export function getGoals() {
  return {
    ...DEFAULT_GOALS,
    ...getJSON(KEYS.GOALS, {}),
  };
}

export function saveGoals(goals) {
  setJSON(KEYS.GOALS, goals);
}

// False only on a brand new install
export function hasSavedAnything() {
  // Other sites on the same github.io address share localStorage, so check our keys
  const ours = [...Object.values(KEYS), 'lastSeenVersion', 'lastExportDate', 'profilePhoto'];
  return ours.some((key) => localStorage.getItem(key) !== null);
}

export function getProfilePhoto() {
  return localStorage.getItem('profilePhoto') || null;
}

export function saveProfilePhoto(dataUrl) {
  localStorage.setItem('profilePhoto', dataUrl);
}

export function removeProfilePhoto() {
  localStorage.removeItem('profilePhoto');
}

export function getLastExportDate() {
  return localStorage.getItem('lastExportDate') || null;
}

export function markExported() {
  localStorage.setItem('lastExportDate', new Date().toISOString());
}

const DEFAULT_SETTINGS = {
  theme: 'charcoal', // see utils/theme.js
  split: 'none',
  accentColor: '#e8734a',
  focus: 'both', // both | fitness | diet
  tabOrder: ['overview', 'fitness', 'diet', 'progress'],
  startTab: 'overview',
  progressArea: 'fitness', // which half of Progress was open last
  hiddenSections: [], // keys from SECTIONS in utils/features.js
  hiddenNutrients: [], // protein | carbs | fat
  layouts: {}, // per page, see utils/layout.js
  exerciseMuscles: {}, // fixes for muscles the app guessed wrong, by exerciseKey
  setTargets: {}, // weekly sets per muscle, when it isn't the default
  liftGoals: {}, // goal one-rep max by exerciseKey
};

export function getSettings() {
  return {
    ...DEFAULT_SETTINGS,
    ...getJSON(KEYS.SETTINGS, {}),
  };
}

export function saveSettings(settings) {
  setJSON(KEYS.SETTINGS, settings);
}
