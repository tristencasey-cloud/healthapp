import { openDB } from 'idb';

const DB_NAME = 'healthapp';

const DB_VERSION = 3;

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
      },
    });
  }
  return dbPromise;
}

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
  const names = new Set();
  allLogs.forEach((log) => {
    if (log.lifts) {
      log.lifts.forEach((lift) => names.add(lift.exercise));
    }
  });
  return Array.from(names).sort();
}

export async function getExerciseHistory(exerciseName) {
  const allLogs = await (await getDB()).getAll('workoutLogs');
  const history = [];
  allLogs.forEach((log) => {
    if (log.lifts) {
      const matching = log.lifts.filter(
        (lift) => lift.exercise.toLowerCase() === exerciseName.toLowerCase()
      );
      if (matching.length > 0) {
        history.push({
          date: log.date,
          lifts: matching,
        });
      }
    }
  });
  return history.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getAllTemplates() {
  return (await getDB()).getAll('workoutTemplates');
}

export async function saveTemplate(template) {
  const db = await getDB();
  if (template.id != null) return db.put('workoutTemplates', template);
  const { id: _id, ...rest } = template;
  return db.add('workoutTemplates', {
    ...rest,
    createdDate: new Date().toISOString(),
  });
}

export async function deleteTemplate(id) {
  return (await getDB()).delete('workoutTemplates', id);
}

export async function getFoodLogsByDate(date) {
  return (await getDB()).getAllFromIndex('foodLogs', 'byDate', date);
}

export async function addFoodLog(entry) {
  return (await getDB()).add('foodLogs', entry);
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

export async function saveBodyStat(stat) {
  return (await getDB()).put('bodyStats', stat);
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

export async function getWaterLog(date) {
  return (await getDB()).get('waterLogs', date);
}

export async function saveWaterLog(log) {
  return (await getDB()).put('waterLogs', log);
}

export async function getAllWaterLogs() {
  return (await getDB()).getAll('waterLogs');
}

export async function importAllData({
  workoutLogs,
  foodLogs,
  foodLibrary,
  bodyStats,
  waterLogs,
  templates,
}) {
  const tx = (await getDB()).transaction(
    ['workoutLogs', 'foodLogs', 'foodLibrary', 'bodyStats', 'waterLogs', 'workoutTemplates'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('workoutLogs').clear(),
    tx.objectStore('foodLogs').clear(),
    tx.objectStore('foodLibrary').clear(),
    tx.objectStore('bodyStats').clear(),
    tx.objectStore('waterLogs').clear(),
    tx.objectStore('workoutTemplates').clear(),
  ]);
  const writes = [
    ...workoutLogs.map((row) => tx.objectStore('workoutLogs').put(row)),
    ...foodLogs.map((row) => tx.objectStore('foodLogs').put(row)),
    ...foodLibrary.map((row) => tx.objectStore('foodLibrary').put(row)),
    ...bodyStats.map((row) => tx.objectStore('bodyStats').put(row)),
    ...waterLogs.map((row) => tx.objectStore('waterLogs').put(row)),
    ...templates.map((row) => tx.objectStore('workoutTemplates').put(row)),
  ];
  await Promise.all(writes);
  await tx.done;
}
