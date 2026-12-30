import { openDB } from 'idb';
import { exerciseKey } from './utils/workouts';

const DB_NAME = 'healthapp';

const DB_VERSION = 4;

let dbPromise = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('workoutLogs')) {
          db.createObjectStore('workoutLogs', {
            keyPath: 'date',
          }).createIndex('byDate', 'date');
        }
        if (!db.objectStoreNames.contains('foodLogs')) {
          db.createObjectStore('foodLogs', {
            keyPath: 'id',
            autoIncrement: true,
          }).createIndex('byDate', 'date');
        }
        if (!db.objectStoreNames.contains('foodLibrary')) {
          db.createObjectStore('foodLibrary', {
            keyPath: 'id',
            autoIncrement: true,
          }).createIndex('byName', 'name');
        }
        if (!db.objectStoreNames.contains('bodyStats')) {
          db.createObjectStore('bodyStats', {
            keyPath: 'date',
          }).createIndex('byDate', 'date');
        }
        if (!db.objectStoreNames.contains('waterLogs')) {
          db.createObjectStore('waterLogs', {
            keyPath: 'date',
          }).createIndex('byDate', 'date');
        }
        if (!db.objectStoreNames.contains('workoutTemplates')) {
          db.createObjectStore('workoutTemplates', {
            keyPath: 'id',
            autoIncrement: true,
          });
        }
        if (!db.objectStoreNames.contains('savedMeals')) {
          db.createObjectStore('savedMeals', {
            keyPath: 'id',
            autoIncrement: true,
          });
        }
      },
    });
  }
  return dbPromise;
}

// ─── Workout Logs ───

export async function getWorkoutLog(date) {
  return (await getDB()).get('workoutLogs', date);
}

export async function saveWorkoutLog(log) {
  return (await getDB()).put('workoutLogs', log);
}

export async function getWorkoutLogsRange(startDate, endDate) {
  const db = await getDB();
  const range = IDBKeyRange.bound(startDate, endDate);
  return db.getAllFromIndex('workoutLogs', 'byDate', range);
}

export async function getAllWorkoutLogs() {
  return (await getDB()).getAll('workoutLogs');
}

export async function getAllCardioTypes() {
  const allLogs = await (await getDB()).getAll('workoutLogs');
  const types = new Set();
  allLogs.forEach((log) => {
    if (log.cardio) {
      log.cardio.forEach((c) => {
        if (c.type && c.type.trim()) {
          types.add(c.type.trim());
        }
      });
    }
  });
  return Array.from(types).sort();
}

export async function getAllExerciseNames() {
  const allLogs = await (await getDB()).getAll('workoutLogs');
  const names = new Map();
  allLogs.forEach((log) => {
    (log.lifts || []).forEach((lift) => {
      const key = exerciseKey(lift.exercise);
      if (key && !names.has(key)) names.set(key, lift.exercise.trim());
    });
  });
  return Array.from(names.values()).sort();
}

export async function getExerciseHistory(exerciseName) {
  const allLogs = await (await getDB()).getAll('workoutLogs');
  const target = exerciseKey(exerciseName);
  return allLogs
    .map((log) => ({
      date: log.date,
      lifts: (log.lifts || []).filter((lift) => exerciseKey(lift.exercise) === target),
    }))
    .filter((session) => session.lifts.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// ─── Workout Templates ───

export async function getAllTemplates() {
  return (await getDB()).getAll('workoutTemplates');
}

export async function saveTemplate(template) {
  const db = await getDB();
  if (template.id != null) return db.put('workoutTemplates', template);
  return db.add('workoutTemplates', {
    ...template,
    createdDate: new Date().toISOString(),
  });
}

export async function deleteTemplate(id) {
  return (await getDB()).delete('workoutTemplates', id);
}

// ─── Food Logs ───

export async function getFoodLogsByDate(date) {
  return (await getDB()).getAllFromIndex('foodLogs', 'byDate', date);
}

export async function addFoodLog(entry) {
  return (await getDB()).add('foodLogs', entry);
}

// Logs a group of foods at once, so it can't end up half logged. Pass a meal to
// save it in the same step.
export async function addFoodLogs(entries, meal = null) {
  const tx = (await getDB()).transaction(['foodLogs', 'savedMeals'], 'readwrite');
  const writes = entries.map((entry) => tx.objectStore('foodLogs').add(entry));
  if (meal) writes.push(tx.objectStore('savedMeals').add(newMeal(meal)));
  await Promise.all([...writes, tx.done]);
}

export async function deleteFoodLog(id) {
  return (await getDB()).delete('foodLogs', id);
}

export async function updateFoodLog(entry) {
  return (await getDB()).put('foodLogs', entry);
}

export async function getAllFoodLogs() {
  return (await getDB()).getAll('foodLogs');
}

// ─── Food Library ───

export async function getAllFoodLibrary() {
  return (await getDB()).getAll('foodLibrary');
}

export async function addToFoodLibrary(food) {
  return (await getDB()).add('foodLibrary', {
    ...food,
    createdDate: new Date().toISOString(),
  });
}

export async function deleteFoodLibraryItem(id) {
  return (await getDB()).delete('foodLibrary', id);
}

// ─── Saved Meals ───

const newMeal = ({ name, foods }) => ({
  name,
  foods: foods.map(({ name, calories, protein, carbs, fat }) => ({
    name,
    calories,
    protein,
    carbs,
    fat,
  })),
  createdDate: new Date().toISOString(),
});

export async function getAllMeals() {
  return (await getDB()).getAll('savedMeals');
}

export async function saveMeal(meal) {
  return (await getDB()).add('savedMeals', newMeal(meal));
}

export async function deleteMeal(id) {
  return (await getDB()).delete('savedMeals', id);
}

// ─── Body Stats ───

export async function saveBodyStat(stat) {
  return (await getDB()).put('bodyStats', stat);
}

// Sets the weight for a day and keeps that day's photo
export async function saveWeight(date, weight) {
  const tx = (await getDB()).transaction('bodyStats', 'readwrite');
  const existing = await tx.store.get(date);
  await tx.store.put({ ...existing, date, weight });
  await tx.done;
}

export async function getBodyStatsRange(startDate, endDate) {
  const db = await getDB();
  const range = IDBKeyRange.bound(startDate, endDate);
  return db.getAllFromIndex('bodyStats', 'byDate', range);
}

export async function getAllBodyStats() {
  return (await getDB()).getAll('bodyStats');
}

export async function deleteBodyStat(date) {
  return (await getDB()).delete('bodyStats', date);
}

// ─── Water Logs ───

export async function getWaterLog(date) {
  return (await getDB()).get('waterLogs', date);
}

export async function saveWaterLog(log) {
  return (await getDB()).put('waterLogs', log);
}

// Read and write in one transaction so quick back-to-back taps all count
export async function addWaterOz(date, oz) {
  const tx = (await getDB()).transaction('waterLogs', 'readwrite');
  const current = (await tx.store.get(date))?.oz || 0;
  const total = Math.max(0, current + oz);
  await tx.store.put({ date, oz: total });
  await tx.done;
  return total;
}

export async function getAllWaterLogs() {
  return (await getDB()).getAll('waterLogs');
}

// ─── First Run ───

export async function hasAnyLogs() {
  const db = await getDB();
  const counts = await Promise.all([...db.objectStoreNames].map((name) => db.count(name)));
  return counts.some((count) => count > 0);
}

// ─── Backup ───

// Replaces everything in one transaction. If any row is bad the whole thing is
// rolled back, so a broken file can't leave you with an empty database.
// Pass null for a store to leave it as it is.
export async function importAllData({ templates, ...stores }) {
  const db = await getDB();
  const entries = Object.entries({ ...stores, workoutTemplates: templates }).filter(
    ([, rows]) => rows !== null
  );
  const tx = db.transaction(
    entries.map(([name]) => name),
    'readwrite'
  );
  const writes = [];
  try {
    entries.forEach(([name, rows]) => {
      const store = tx.objectStore(name);
      writes.push(store.clear());
      rows.forEach((row) => writes.push(store.put(row)));
    });
    await Promise.all([...writes, tx.done]);
  } catch (err) {
    try {
      tx.abort();
    } catch {
      // already aborted
    }
    await Promise.allSettled([...writes, tx.done]);
    throw err;
  }
}
