import { useEffect, useState } from 'react';
import { showToast } from '../components/Toast';
import Sparkline from '../components/charts/Sparkline';
import { getAllBodyStats, saveBodyStat, deleteBodyStat } from '../db';
import { getProfile, getGoals, saveProfile, saveGoals } from '../storage';
import { useSettings } from '../settings';
import CustomizeSettings from '../components/settings/CustomizeSettings';
import DataSettings from '../components/settings/DataSettings';
import ProfilePhoto from '../components/settings/ProfilePhoto';
import { shownNutrients, usesArea } from '../utils/features';
import { localDateStr, compressImage, formatDate } from '../utils/helpers';
import { calculateTDEE, calculateAutoGoals } from '../utils/tdee';
import { SPLITS } from '../utils/splits';

const SECTIONS = [
  { key: 'profile', label: 'Profile' },
  { key: 'goals', label: 'Goals' },
  { key: 'body', label: 'Body' },
  { key: 'customize', label: 'Customize' },
  { key: 'data', label: 'Data' },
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

  // Without this, the next edit would save the pre-import values back over the
  // imported ones.
  async function reloadFromStorage() {
    setProfile(getProfile());
    setGoals(getGoals());
    reloadSettings();
    await loadBodyStats();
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
      <div className="tab-row settings-tabs">
        {SECTIONS.map(({ key, label }) => (
          <button
            key={key}
            className={`tab-btn ${section === key ? 'active' : ''}`}
            onClick={() => setSection(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {section === 'profile' && (
        <div className="section">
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
          <ProfilePhoto />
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
                {shownNutrients(settings).map(({ key, label, unit }) => (
                  <div key={key} className="input-group">
                    <label>{key === 'calories' ? 'Daily Calories' : `${label} (${unit})`}</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={goals[key] === 0 ? '' : String(goals[key])}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        updateGoals(key, parseInt(val) || 0);
                      }}
                      disabled={goals.mode === 'auto'}
                    />
                  </div>
                ))}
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
      {section === 'customize' && <CustomizeSettings />}
      {section === 'data' && <DataSettings onImported={reloadFromStorage} />}
    </div>
  );
}
