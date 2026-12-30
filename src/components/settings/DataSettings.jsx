import { useState } from 'react';
import { showToast } from '../Toast';
import {
  getAllBodyStats,
  getAllFoodLibrary,
  getAllFoodLogs,
  getAllMeals,
  getAllTemplates,
  getAllWaterLogs,
  getAllWorkoutLogs,
  importAllData,
} from '../../db';
import {
  getGoals,
  getLastExportDate,
  getProfile,
  getProfilePhoto,
  getSettings,
  markExported,
  removeProfilePhoto,
  saveGoals,
  saveProfile,
  saveProfilePhoto,
  saveSettings,
} from '../../storage';
import { parseBackup } from '../../utils/backup';
import { localDateStr } from '../../utils/helpers';

// Export and import. onImported runs once everything has been replaced.
export default function DataSettings({ onImported }) {
  const [importStatus, setImportStatus] = useState('idle');
  const [pendingImport, setPendingImport] = useState(null);
  const [lastExport, setLastExport] = useState(() => getLastExportDate());

  function getBackupStatus() {
    if (!lastExport) return { label: 'Never backed up', overdue: true };
    const days = Math.floor((Date.now() - new Date(lastExport).getTime()) / 86400000);
    let label = `Backed up ${days} days ago`;
    if (days === 0) label = 'Backed up today';
    else if (days === 1) label = 'Backed up yesterday';
    else if (days >= 60) label = `Backed up ${Math.floor(days / 30)} months ago`;
    return { label, overdue: days >= 30 };
  }

  async function exportData() {
    const [workoutLogs, foodLogs, foodLibrary, allBodyStats, waterLogs, templates, savedMeals] =
      await Promise.all([
        getAllWorkoutLogs(),
        getAllFoodLogs(),
        getAllFoodLibrary(),
        getAllBodyStats(),
        getAllWaterLogs(),
        getAllTemplates(),
        getAllMeals(),
      ]);
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      indexedDB: {
        workoutLogs,
        foodLogs,
        foodLibrary,
        bodyStats: allBodyStats,
        waterLogs,
        templates,
        savedMeals,
      },
      localStorage: {
        profile: getProfile(),
        goals: getGoals(),
        settings: getSettings(),
        profilePhoto: getProfilePhoto(),
      },
    };
    const blob = new Blob([JSON.stringify(backup)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `healthapp-backup-${localDateStr()}.json`;
    link.click();
    // Safari can still be reading the blob when click() returns
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    markExported();
    setLastExport(new Date().toISOString());
  }

  function handleImportFile(file) {
    if (file) setPendingImport(file);
  }

  async function confirmImport() {
    const file = pendingImport;
    setPendingImport(null);
    setImportStatus('loading');
    try {
      const { data, local, missingBodyStats } = parseBackup(await file.text());
      await importAllData(data);
      saveProfile(local.profile || {});
      saveGoals(local.goals || {});
      // On top of the current ones, so an older backup can't reset newer settings
      const { theme, ...settings } = local.settings || {};
      // 'dark' is all there was before v0.10.0, so it isn't a choice anyone made
      if (theme && theme !== 'dark') settings.theme = theme;
      saveSettings({ ...getSettings(), ...settings });
      if (local.profilePhoto) saveProfilePhoto(local.profilePhoto);
      else removeProfilePhoto();
      await onImported();
      showToast(missingBodyStats ? 'Imported (backup had no body stats)' : 'Import successful');
    } catch {
      showToast('Import failed. Your data was not changed', 'error');
    } finally {
      setImportStatus('idle');
    }
  }

  return (
    <div className="section">
      <div className="form-card">
        <h3 className="card-title">Data</h3>
        <p className="data-card-hint">
          Export saves everything — workouts, food logs, body stats, settings, and photos — to a
          JSON file in your Downloads folder.
        </p>
        {(() => {
          const { label, overdue } = getBackupStatus();
          return (
            <div className={`backup-status ${overdue ? 'overdue' : 'ok'}`}>
              <span className="backup-status-label">{label}</span>
              {overdue && (
                <span className="backup-status-hint">We recommend backing up once a month</span>
              )}
            </div>
          );
        })()}
        <button className="btn-primary" onClick={exportData}>
          Export Data
        </button>
        <div className="data-divider" />
        {pendingImport ? (
          <div className="import-confirm-panel">
            <p className="import-confirm-msg">
              This will overwrite <strong>all</strong> current data. This cannot be undone.
            </p>
            <div className="import-confirm-actions">
              <button className="btn-danger" onClick={confirmImport}>
                Confirm Import
              </button>
              <button className="btn-secondary" onClick={() => setPendingImport(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <label
            className={`btn-secondary data-import-label${importStatus === 'loading' ? ' disabled' : ''}`}
          >
            {importStatus === 'loading' ? 'Importing…' : 'Import Data'}
            <input
              type="file"
              accept=".json"
              style={{
                display: 'none',
              }}
              disabled={importStatus === 'loading'}
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
