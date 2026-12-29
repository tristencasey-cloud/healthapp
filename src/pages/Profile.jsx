import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Cropper from 'react-easy-crop';
import { showToast } from '../components/Toast';
import Sparkline from '../components/charts/Sparkline';
import {
  getAllWorkoutLogs,
  getAllFoodLogs,
  getAllFoodLibrary,
  getAllWaterLogs,
  getAllTemplates,
  getAllMeals,
  importAllData,
  getAllBodyStats,
  saveBodyStat,
  deleteBodyStat,
} from '../db';
import {
  getProfile,
  getGoals,
  getSettings,
  getProfilePhoto,
  getLastExportDate,
  saveProfilePhoto,
  markExported,
  saveProfile,
  saveGoals,
  saveSettings,
  removeProfilePhoto,
} from '../storage';
import { useSettings } from '../settings';
import FocusPicker from '../components/FocusPicker';
import { usesArea } from '../utils/features';
import { localDateStr, compressImage, formatDate } from '../utils/helpers';
import { calculateTDEE, calculateAutoGoals } from '../utils/tdee';
import { parseBackup } from '../utils/backup';
import { SPLITS } from '../utils/splits';

const ACCENT_PRESETS = [
  '#F97316',
  '#3B82F6',
  '#8B5CF6',
  '#10B981',
  '#F43F5E',
  '#06B6D4',
  '#EC4899',
  '#F59E0B',
  '#84CC16',
  '#6366F1',
];

// In auto mode the goals track the profile, so recalculate on every change
function withAutoGoals(profile, goals) {
  const auto = calculateAutoGoals(profile, goals.weightGoal);
  return auto ? { ...goals, ...auto } : goals;
}

export default function Profile({ onClose }) {
  const [profile, setProfile] = useState(getProfile());
  const [goals, setGoals] = useState(() => {
    const saved = getGoals();
    return saved.mode === 'auto' ? withAutoGoals(getProfile(), saved) : saved;
  });
  const { settings, updateSettings, reloadSettings } = useSettings();
  const tdee = calculateTDEE(profile);
  const usesDiet = usesArea(settings, 'diet');
  const usesFitness = usesArea(settings, 'fitness');
  const [section, setSection] = useState('profile');
  const [bodyWeight, setBodyWeight] = useState('');
  const [logDate, setLogDate] = useState(localDateStr());
  const [bodyStats, setBodyStats] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [photoViewer, setPhotoViewer] = useState(null);
  const [showAllWeights, setShowAllWeights] = useState(false);
  const [hexInput, setHexInput] = useState((settings.accentColor || '#e8734a').replace('#', ''));
  const [profilePhoto, setProfilePhoto] = useState(() => getProfilePhoto());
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

  const [showCrop, setShowCrop] = useState(false);
  const [cropSrc, setCropSrc] = useState(null);
  const [crop, setCrop] = useState({
    x: 0,
    y: 0,
  });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const onCropComplete = useCallback((area, areaPixels) => setCroppedAreaPixels(areaPixels), []);

  async function cropToSquare(src, area) {
    const img = new Image();
    img.src = src;
    await new Promise((resolve) => {
      img.onload = resolve;
    });
    const canvas = document.createElement('canvas');
    const size = Math.min(area.width, area.height);
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(img, area.x, area.y, size, size, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.75);
  }

  async function saveCrop() {
    if (!croppedAreaPixels || !cropSrc) return;
    const cropped = await cropToSquare(cropSrc, croppedAreaPixels);
    saveProfilePhoto(cropped);
    setProfilePhoto(cropped);
    setShowCrop(false);
    setCropSrc(null);
  }

  function openCrop() {
    setCropSrc(profilePhoto);
    setCrop({
      x: 0,
      y: 0,
    });
    setZoom(1);
    setShowCrop(true);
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
      saveSettings({ ...getSettings(), ...local.settings });
      if (local.profilePhoto) saveProfilePhoto(local.profilePhoto);
      else removeProfilePhoto();
      await reloadFromStorage();
      showToast(missingBodyStats ? 'Imported (backup had no body stats)' : 'Import successful');
    } catch {
      showToast('Import failed. Your data was not changed', 'error');
    } finally {
      setImportStatus('idle');
    }
  }

  // Without this, the next edit would save the pre-import values back over the
  // imported ones.
  async function reloadFromStorage() {
    setProfile(getProfile());
    setGoals(getGoals());
    reloadSettings();
    setHexInput(getSettings().accentColor.replace('#', ''));
    setProfilePhoto(getProfilePhoto());
    await loadBodyStats();
  }

  function handleAccentChange(hex) {
    const color = hex.startsWith('#') ? hex : `#${hex}`;
    updateSettings({ accentColor: color });
    setHexInput(color.replace('#', ''));
  }

  function commitHexInput() {
    const raw = hexInput.trim();
    const hex = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      handleAccentChange(hex);
    } else {
      setHexInput((settings.accentColor || '#e8734a').replace('#', ''));
    }
  }

  useEffect(() => {
    if (goals.mode === 'auto') saveGoals(goals);
    loadBodyStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on open
  }, []);

  async function loadBodyStats() {
    const all = await getAllBodyStats();
    setBodyStats(all);
    const withPhotos = all.filter((s) => s.photo);
    setPhotos(withPhotos);
  }

  function updateProfile(key, value) {
    const updated = { ...profile, [key]: value };
    setProfile(updated);
    saveProfile(updated);
    if (goals.mode === 'auto') {
      const nextGoals = withAutoGoals(updated, goals);
      setGoals(nextGoals);
      saveGoals(nextGoals);
    }
  }

  function updateGoals(key, value) {
    let updated = { ...goals, [key]: value };
    if (key === 'weightGoal' && goals.mode === 'auto') updated = withAutoGoals(profile, updated);
    setGoals(updated);
    saveGoals(updated);
  }

  function applyAutoGoals() {
    if (!tdee) return;
    const updated = withAutoGoals(profile, { ...goals, mode: 'auto' });
    setGoals(updated);
    saveGoals(updated);
    flashSaved();
  }

  function switchToManual() {
    const updated = {
      ...goals,
      mode: 'manual',
    };
    setGoals(updated);
    saveGoals(updated);
  }

  async function logBodyWeight() {
    const weight = parseFloat(bodyWeight);
    if (!(weight > 0) || !logDate) return;
    const existing = bodyStats.find((s) => s.date === logDate) || { date: logDate };
    await saveBodyStat({ ...existing, weight });
    setBodyWeight('');
    setLogDate(localDateStr());
    await loadBodyStats();
    flashSaved();
  }

  // A weigh-in and a progress photo from the same day share one record, so
  // deleting one has to leave the other in place.
  async function deleteStatField(date, field) {
    const stat = bodyStats.find((s) => s.date === date);
    if (!stat) return;
    const { [field]: _removed, ...rest } = stat;
    if (rest.weight || rest.photo) await saveBodyStat(rest);
    else await deleteBodyStat(date);
    await loadBodyStats();
  }

  async function handlePhotoUpload(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const photo = await compressImage(file, 400, 0.6);
      const today = localDateStr();
      const existing = bodyStats.find((s) => s.date === today) || { date: today };
      await saveBodyStat({ ...existing, photo });
      await loadBodyStats();
      flashSaved();
    } catch {
      showToast("Couldn't load that photo", 'error');
    }
    input.value = '';
  }

  async function handleProfilePhotoUpload(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const photo = await compressImage(file, 400, 0.85);
      saveProfilePhoto(photo);
      setProfilePhoto(photo);
    } catch {
      showToast("Couldn't load that photo", 'error');
    }
    input.value = '';
  }

  function flashSaved() {
    showToast('Saved');
  }
  const weightData = bodyStats
    .filter((s) => s.weight)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => ({
      date: s.date,
      value: s.weight,
    }));

  return (
    <div className="page profile-page">
      <div className="profile-header">
        <h1 className="page-title">Settings</h1>
        <button className="btn-close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="tab-row">
        <button
          className={`tab-btn ${section === 'profile' ? 'active' : ''}`}
          onClick={() => setSection('profile')}
        >
          Profile
        </button>
        <button
          className={`tab-btn ${section === 'goals' ? 'active' : ''}`}
          onClick={() => setSection('goals')}
        >
          Goals
        </button>
        <button
          className={`tab-btn ${section === 'body' ? 'active' : ''}`}
          onClick={() => setSection('body')}
        >
          Body
        </button>
        <button
          className={`tab-btn ${section === 'customize' ? 'active' : ''}`}
          onClick={() => setSection('customize')}
        >
          Customization
        </button>
      </div>
      {section === 'profile' && (
        <div className="section">
          <div className="form-card">
            <h3 className="card-title">What do you track?</h3>
            <FocusPicker value={settings.focus} onChange={(focus) => updateSettings({ focus })} />
            <p className="text-muted focus-note">
              {settings.focus === 'both'
                ? 'You see everything.'
                : `${settings.focus === 'diet' ? 'Fitness' : 'Diet'} is hidden. Nothing gets deleted, and it all comes back if you switch.`}
            </p>
          </div>
          <div className="form-card">
            {usesDiet && (
              <>
                <div className="input-group">
                  <label>Age</label>
                  <input
                    type="number"
                    value={profile.age || ''}
                    onChange={(e) => updateProfile('age', parseInt(e.target.value) || null)}
                  />
                </div>
              </>
            )}
            <div className="input-group">
              <label>Sex</label>
              <select value={profile.sex} onChange={(e) => updateProfile('sex', e.target.value)}>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            {usesDiet && (
              <>
                <div className="input-group">
                  <label>Height</label>
                  <div className="form-row">
                    <input
                      type="number"
                      placeholder="ft"
                      value={profile.heightFt || ''}
                      onChange={(e) => updateProfile('heightFt', parseInt(e.target.value) || null)}
                    />
                    <input
                      type="number"
                      placeholder="in"
                      value={profile.heightIn || ''}
                      onChange={(e) => updateProfile('heightIn', parseInt(e.target.value) || null)}
                    />
                  </div>
                </div>
              </>
            )}
            <div className="input-group">
              <label>Starting Weight (lbs)</label>
              <input
                type="number"
                value={profile.weight || ''}
                onChange={(e) => updateProfile('weight', parseFloat(e.target.value) || null)}
              />
            </div>
            {usesDiet && (
              <>
                <div className="input-group">
                  <label>Weight Goal</label>
                  <select
                    value={goals.weightGoal || 'maintain'}
                    onChange={(e) => updateGoals('weightGoal', e.target.value)}
                  >
                    <option value="lose">Lose Weight</option>
                    <option value="maintain">Stay the Same</option>
                    <option value="gain">Gain Weight</option>
                  </select>
                </div>
                <div className="input-group">
                  <label>Activity Level</label>
                  <select
                    value={profile.activityLevel}
                    onChange={(e) => updateProfile('activityLevel', e.target.value)}
                  >
                    <option value="sedentary">Sedentary</option>
                    <option value="lightly_active">Lightly Active</option>
                    <option value="moderately_active">Moderately Active</option>
                    <option value="very_active">Very Active</option>
                  </select>
                </div>
              </>
            )}
            {usesDiet && tdee && (
              <div className="tdee-result">
                <span>Estimated TDEE</span>
                <strong>{tdee} cal/day</strong>
              </div>
            )}
          </div>
        </div>
      )}
      {section === 'goals' && (
        <div className="section">
          <div className="form-card">
            {usesDiet && (
              <>
                <div className="goals-mode-toggle">
                  <button
                    className={`tab-btn ${goals.mode === 'auto' ? 'active' : ''}`}
                    onClick={applyAutoGoals}
                    disabled={!tdee}
                  >
                    Auto (TDEE)
                  </button>
                  <button
                    className={`tab-btn ${goals.mode === 'manual' ? 'active' : ''}`}
                    onClick={switchToManual}
                  >
                    Manual
                  </button>
                </div>
                {goals.mode === 'auto' && (
                  <p
                    className="text-muted"
                    style={{
                      marginBottom: 12,
                    }}
                  >
                    {{
                      lose: `Set to 500 cal under your ${tdee ?? ''} maintenance to lose weight.`,
                      gain: `Set to 300 cal over your ${tdee ?? ''} maintenance to gain weight.`,
                    }[goals.weightGoal] || 'Set to your maintenance calories.'}{' '}
                    Updates when you change your profile.
                  </p>
                )}
                <div className="input-group">
                  <label>Daily Calories</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={goals.calories === 0 ? '' : String(goals.calories)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      updateGoals('calories', parseInt(val) || 0);
                    }}
                    disabled={goals.mode === 'auto'}
                  />
                </div>
                <div className="input-group">
                  <label>Protein (g)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={goals.protein === 0 ? '' : String(goals.protein)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      updateGoals('protein', parseInt(val) || 0);
                    }}
                    disabled={goals.mode === 'auto'}
                  />
                </div>
                <div className="input-group">
                  <label>Carbs (g)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={goals.carbs === 0 ? '' : String(goals.carbs)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      updateGoals('carbs', parseInt(val) || 0);
                    }}
                    disabled={goals.mode === 'auto'}
                  />
                </div>
                <div className="input-group">
                  <label>Fat (g)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={goals.fat === 0 ? '' : String(goals.fat)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      updateGoals('fat', parseInt(val) || 0);
                    }}
                    disabled={goals.mode === 'auto'}
                  />
                </div>
              </>
            )}
            {usesFitness && (
              <>
                <div className="input-group">
                  <label>Workouts Per Week</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={goals.workoutsPerWeek === 0 ? '' : String(goals.workoutsPerWeek)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      updateGoals('workoutsPerWeek', parseInt(val) || 0);
                    }}
                  />
                </div>
                <div className="input-group">
                  <label>Workout Split</label>
                  <select
                    value={settings.split}
                    onChange={(e) => updateSettings({ split: e.target.value })}
                  >
                    {Object.entries(SPLITS).map(([key, { label }]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {section === 'body' && (
        <div className="section">
          <div className="form-card">
            <h3 className="card-title">Log Body Weight</h3>
            <div className="input-group">
              <label>Date</label>
              <input
                type="date"
                value={logDate}
                max={localDateStr()}
                onChange={(e) => setLogDate(e.target.value)}
              />
            </div>
            <div className="form-row weight-input-row">
              <input
                className="weight-input"
                type="number"
                step="0.1"
                placeholder="Weight (lbs)"
                value={bodyWeight}
                onChange={(e) => setBodyWeight(e.target.value)}
                style={{
                  fontSize: '22px',
                  fontWeight: 600,
                  color: '#ede9e0',
                  WebkitTextFillColor: '#ede9e0',
                  padding: '14px 16px',
                  textAlign: 'center',
                }}
              />
              <button className="btn-primary" onClick={logBodyWeight}>
                Log
              </button>
            </div>
          </div>
          <div
            className="card"
            style={{
              '--i': 1,
            }}
          >
            <h3 className="card-title">Weight History</h3>
            <Sparkline
              data={(() => {
                if (!profile.weight || weightData.length === 0) return weightData;
                const d = new Date(weightData[0].date + 'T12:00:00');
                d.setDate(d.getDate() - 1);
                return [
                  {
                    date: localDateStr(d),
                    value: profile.weight,
                  },
                  ...weightData,
                ];
              })()}
              width={300}
              height={80}
              color="var(--accent)"
            />
            {weightData.length > 0 && (
              <div className="weight-history-list">
                {weightData
                  .slice(showAllWeights ? 0 : -5)
                  .reverse()
                  .map((d) => (
                    <div key={d.date} className="weight-history-item">
                      <span>{formatDate(d.date)}</span>
                      <span>{d.value} lbs</span>
                      <button
                        className="btn-delete-stat"
                        onClick={() => deleteStatField(d.date, 'weight')}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                {weightData.length > 5 && (
                  <button
                    className="btn-small"
                    style={{
                      marginTop: 10,
                      width: '100%',
                    }}
                    onClick={() => setShowAllWeights(!showAllWeights)}
                  >
                    {showAllWeights ? 'Show less' : `Show all (${weightData.length})`}
                  </button>
                )}
              </div>
            )}
          </div>
          <div
            className="card"
            style={{
              '--i': 2,
            }}
          >
            <h3 className="card-title">Progress Photos</h3>
            <label className="btn-secondary photo-upload-btn">
              + Add Photo
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                style={{
                  display: 'none',
                }}
              />
            </label>
            {photos.length > 0 ? (
              <div className="photo-grid">
                {[...photos]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((p) => (
                    <div key={p.date} className="photo-thumb" onClick={() => setPhotoViewer(p)}>
                      <img src={p.photo} alt={`Progress ${p.date}`} />
                      <span className="photo-date">{formatDate(p.date)}</span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="empty-state">No progress photos yet</div>
            )}
          </div>
          {photoViewer && (
            <div className="modal-overlay" onClick={() => setPhotoViewer(null)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <button className="btn-close" onClick={() => setPhotoViewer(null)}>
                  ×
                </button>
                <img src={photoViewer.photo} alt={`Progress ${photoViewer.date}`} />
                <p>{formatDate(photoViewer.date)}</p>
                {photoViewer.weight && <p>{photoViewer.weight} lbs</p>}
                <button
                  className="btn-danger"
                  onClick={async () => {
                    await deleteStatField(photoViewer.date, 'photo');
                    setPhotoViewer(null);
                  }}
                >
                  Delete Photo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {section === 'customize' && (
        <div className="section">
          <div className="form-card">
            <h3 className="card-title">Accent Color</h3>
            <div
              className="color-preview-strip"
              style={{
                background: settings.accentColor || '#e8734a',
              }}
            >
              <span className="color-preview-label">Tap to pick custom color</span>
              <input
                type="color"
                value={settings.accentColor || '#e8734a'}
                onChange={(e) => handleAccentChange(e.target.value)}
                className="color-preview-input"
              />
            </div>
            <div className="hex-input-row">
              <span className="hex-hash">#</span>
              <input
                type="text"
                className="hex-input"
                value={hexInput.toUpperCase()}
                onChange={(e) =>
                  setHexInput(e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6))
                }
                onBlur={commitHexInput}
                onKeyDown={(e) => e.key === 'Enter' && commitHexInput()}
                placeholder="E8734A"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
              />
            </div>
            <span className="color-presets-label">Presets</span>
            <div className="color-swatch-grid">
              {ACCENT_PRESETS.map((color) => (
                <button
                  key={color}
                  className={`color-swatch ${settings.accentColor === color ? 'active' : ''}`}
                  style={{
                    background: color,
                  }}
                  onClick={() => handleAccentChange(color)}
                />
              ))}
            </div>
          </div>
          <div
            className="form-card"
            style={{
              marginTop: 16,
            }}
          >
            <h3 className="card-title">Profile Photo</h3>
            <div className="pfp-section">
              <div className="pfp-circle-wrap">
                {profilePhoto ? (
                  <img src={profilePhoto} className="pfp-circle" alt="Profile" />
                ) : (
                  <div className="pfp-circle pfp-placeholder" />
                )}
              </div>
              <div className="pfp-actions">
                <label className="pfp-btn pfp-btn-primary">
                  {profilePhoto ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{
                      display: 'none',
                    }}
                    onChange={handleProfilePhotoUpload}
                  />
                </label>
                {profilePhoto && (
                  <button className="pfp-btn" onClick={openCrop}>
                    Crop
                  </button>
                )}
                {profilePhoto && (
                  <button
                    className="pfp-btn pfp-btn-danger"
                    onClick={() => {
                      removeProfilePhoto();
                      setProfilePhoto(null);
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          {showCrop &&
            createPortal(
              <div className="crop-overlay">
                <div className="crop-area">
                  <Cropper
                    image={cropSrc}
                    crop={crop}
                    zoom={zoom}
                    aspect={1}
                    cropShape="round"
                    showGrid={false}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={onCropComplete}
                  />
                </div>
                <div className="crop-actions">
                  <button className="btn-primary" onClick={saveCrop}>
                    {'Crop & Save'}
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setShowCrop(false);
                      setCropSrc(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>,
              document.body
            )}
          <div
            className="form-card"
            style={{
              marginTop: 16,
            }}
          >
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
      )}
    </div>
  );
}
