const STORES = ['workoutLogs', 'foodLogs', 'foodLibrary', 'bodyStats', 'waterLogs', 'templates'];

const isWater = (row) => row?.oz !== undefined;
const hasBodyData = (row) => row?.weight !== undefined || row?.photo !== undefined;

// Backups made by v0.9.0 through v0.9.3 skipped body stats, which shifted
// everything after it: water logs landed in bodyStats, templates in waterLogs,
// and the templates key went missing. Put them back where they belong.
function repairShiftedStores(stores) {
  if (stores.templates !== undefined) return { stores, missingBodyStats: false };
  const alreadyCorrect =
    (stores.waterLogs || []).some(isWater) || (stores.bodyStats || []).some(hasBodyData);
  if (alreadyCorrect) return { stores, missingBodyStats: false };
  return {
    stores: {
      ...stores,
      bodyStats: undefined,
      waterLogs: stores.bodyStats,
      templates: stores.waterLogs,
    },
    missingBodyStats: true,
  };
}

export function parseBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.version !== 1 || !backup.indexedDB || !backup.localStorage) {
    throw new Error('Invalid backup file');
  }
  const { stores, missingBodyStats } = repairShiftedStores(backup.indexedDB);
  const data = {};
  STORES.forEach((name) => {
    const rows = stores[name] ?? [];
    if (!Array.isArray(rows)) throw new Error(`Invalid backup file: ${name}`);
    data[name] = rows;
  });
  // null tells the importer to leave the body stats on this device alone
  if (missingBodyStats) data.bodyStats = null;
  return { data, local: backup.localStorage, missingBodyStats };
}
