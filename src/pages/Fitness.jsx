import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Sparkline from '../components/Sparkline';
import {
  getWorkoutLog,
  getAllExerciseNames,
  getAllCardioTypes,
  getAllTemplates,
  getAllWorkoutLogs,
  getExerciseHistory,
  saveWorkoutLog,
  saveTemplate,
  deleteTemplate,
} from '../db';
import { getSettings } from '../storage';
import { showToast } from '../components/Toast';
import { localDateStr, formatDateFull, formatDate, formatDuration } from '../utils/helpers';
import { SPLITS } from '../utils/splits';
import {
  MUSCLE_GROUP_ORDER,
  buildExerciseMap,
  exerciseKey,
  getLiftVolume,
  getMuscleGroup,
  lastSets,
  roundWeight,
  withSetData,
} from '../utils/workouts';

const EMPTY_CARDIO = { type: '', duration: '', distance: '', calories: '' };
const MAX_SETS = 50;

const countLabel = (n) => `${n} exercise${n === 1 ? '' : 's'}`;

// "3 × 5 @ 185 lbs" for a template exercise, going by the working sets
function formatPlan(ex) {
  if (!ex.setData) return `${ex.sets} × ${ex.reps} @ ${ex.weight} lbs`;
  const working = ex.setData.filter((set) => !set.isWarmup);
  const shown = working.length > 0 ? working : ex.setData;
  return `${shown.length} × ${shown[0]?.reps ?? 0} @ ${shown[0]?.weight ?? 0} lbs`;
}

function readSavedTimer() {
  try {
    return JSON.parse(localStorage.getItem('workoutTimerStart'));
  } catch {
    return null;
  }
}

export default function Fitness() {
  const [date, setDate] = useState(localDateStr());
  // date stays null until the first load, which blocks saves over an unread log
  const [workout, setWorkout] = useState({
    date: null,
    lifts: [],
    cardio: [],
  });
  const [exerciseNames, setExerciseNames] = useState([]);
  const [section, setSection] = useState('lifts');
  const [settings, setSettings] = useState(getSettings());
  const [splitDay, setSplitDay] = useState(null);
  const [showLiftForm, setShowLiftForm] = useState(false);
  const [liftExercise, setLiftExercise] = useState('');
  const [liftSets, setLiftSets] = useState('');
  const [liftReps, setLiftReps] = useState('');
  const [liftWeight, setLiftWeight] = useState('');
  const [filteredNames, setFilteredNames] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [exerciseHistory, setExerciseHistory] = useState(null);
  const [historyExercise, setHistoryExercise] = useState('');
  const [editingLiftIdx, setEditingLiftIdx] = useState(null);
  const [editSets, setEditSets] = useState([]);
  const [editingCardioIdx, setEditingCardioIdx] = useState(null);
  const [editCardioData, setEditCardioData] = useState(EMPTY_CARDIO);
  const [timerStart, setTimerStart] = useState(null);
  const [timerDate, setTimerDate] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showManualTime, setShowManualTime] = useState(false);
  const [manualMinutes, setManualMinutes] = useState('');
  const [showCardioForm, setShowCardioForm] = useState(false);
  const [cardioType, setCardioType] = useState('');
  const [cardioDuration, setCardioDuration] = useState('');
  const [cardioDistance, setCardioDistance] = useState('');
  const [cardioCalories, setCardioCalories] = useState('');
  const [cardioTypes, setCardioTypes] = useState([]);
  const [filteredCardioTypes, setFilteredCardioTypes] = useState([]);
  const [showCardioSuggestions, setShowCardioSuggestions] = useState(false);
  const [progressData, setProgressData] = useState([]);
  const [progressSearch, setProgressSearch] = useState('');
  const [progressSort, setProgressSort] = useState('alpha');
  const [groupByMuscle, setGroupByMuscle] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [expandedExercise, setExpandedExercise] = useState(null);
  const [expandedHistory, setExpandedHistory] = useState([]);
  const [loadingExpandHistory, setLoadingExpandHistory] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [showTemplatePanel, setShowTemplatePanel] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState(null);
  const [templateChecks, setTemplateChecks] = useState({});
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const [showNewTemplate, setShowNewTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateExercises, setNewTemplateExercises] = useState([]);
  const suggestionsRef = useRef(null);
  const cardioSuggestionsRef = useRef(null);

  useEffect(() => {
    let stale = false;
    getWorkoutLog(date).then((log) => {
      if (stale) return;
      const loaded = { lifts: [], cardio: [], ...log, date };
      setWorkout(loaded);
      setSplitDay(loaded.splitDay || null);
    });
    loadExerciseNames();
    loadCardioTypes();
    loadTemplates();
    setSettings(getSettings());
    setShowManualTime(false);
    setManualMinutes('');
    // Open editors point at a row index on the day being left
    closeSetEditor();
    cancelEditCardio();
    // Filled in from sessions before the day being left
    setActiveTemplate(null);
    setExerciseHistory(null);
    const timer = readSavedTimer();
    setTimerStart(timer?.startedAt ?? null);
    setTimerDate(timer?.date ?? null);
    setElapsedSec(
      timer ? Math.floor((Date.now() - new Date(timer.startedAt).getTime()) / 1000) : 0
    );
    return () => {
      stale = true;
    };
  }, [date]);

  useEffect(() => {
    if (section === 'progress') {
      loadProgressData();
    }
  }, [section]);

  useEffect(() => {
    if (!timerStart) return;
    const interval = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - new Date(timerStart).getTime()) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerStart]);

  // Every edit to the day on screen goes through here. Skips the write if the log
  // for this date hasn't loaded yet, so one day can't be saved over another.
  async function updateWorkout(changes) {
    if (workout.date !== date) return false;
    const updated = { ...workout, ...changes };
    await saveWorkoutLog(updated);
    setWorkout((cur) => (cur.date === updated.date ? updated : cur));
    return true;
  }

  async function loadExerciseNames() {
    const names = await getAllExerciseNames();
    setExerciseNames(names);
  }

  async function loadCardioTypes() {
    const types = await getAllCardioTypes();
    setCardioTypes(types);
  }

  async function loadTemplates() {
    const loaded = await getAllTemplates();
    setTemplates(loaded);
  }

  function formatLift(lift) {
    if (!lift.setData) return `${lift.sets}×${lift.reps} @ ${lift.weight} lbs`;
    const warmups = lift.setData.filter((set) => set.isWarmup);
    const workingSets = lift.setData.filter((set) => !set.isWarmup);
    const shownSets = workingSets.length > 0 ? workingSets : lift.setData;
    const parts = shownSets.map((set) => `${set.reps}×${set.weight}`);
    const summary = `${shownSets.length} set${shownSets.length !== 1 ? 's' : ''}: ${parts.join(', ')} lbs`;
    return warmups.length > 0 ? `${warmups.length}W · ${summary}` : summary;
  }

  async function loadProgressData() {
    setLoadingProgress(true);
    try {
      const allLogs = await getAllWorkoutLogs();
      const result = Object.values(buildExerciseMap(allLogs))
        .map(({ name, byDate }) => {
          const dates = Object.keys(byDate).sort();
          const sparklineData = dates.map((d) => ({ date: d, value: byDate[d] }));
          return {
            name,
            pr: Math.max(...sparklineData.map((p) => p.value)),
            prevSessionWeight: dates.length >= 2 ? byDate[dates[dates.length - 2]] : null,
            sparklineData,
            lastDate: dates[dates.length - 1],
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      setProgressData(result);
    } finally {
      setLoadingProgress(false);
    }
  }

  async function handleToggleExercise(name) {
    if (expandedExercise === name) {
      setExpandedExercise(null);
      setExpandedHistory([]);
      return;
    }
    setExpandedExercise(name);
    setLoadingExpandHistory(true);
    const history = await getExerciseHistory(name);
    setExpandedHistory(history);
    setLoadingExpandHistory(false);
  }

  function handleDateNav(dir) {
    const d = new Date(date + 'T12:00:00');
    d.setDate(d.getDate() + dir);
    setDate(localDateStr(d));
  }

  async function handleSplitDayChange(day) {
    const next = splitDay === day ? null : day;
    if (await updateWorkout({ splitDay: next || undefined })) setSplitDay(next);
  }

  function handleExerciseInput(val) {
    setLiftExercise(val);
    if (val.length > 0) {
      const filtered = exerciseNames.filter((n) => n.toLowerCase().includes(val.toLowerCase()));
      setFilteredNames(filtered);
      setShowSuggestions(filtered.length > 0);
    } else {
      setShowSuggestions(false);
    }
  }

  function selectSuggestion(name) {
    setLiftExercise(name);
    setShowSuggestions(false);
    lookupHistory(name);
  }

  async function lookupHistory(name) {
    const history = await getExerciseHistory(name);
    setExerciseHistory(history.find((session) => session.date < date) ?? null);
    setHistoryExercise(name);
  }

  // Turns the add-lift inputs into a lift, or returns null if they don't make sense
  function readLiftForm() {
    const sets = parseInt(liftSets);
    const reps = parseInt(liftReps);
    const weight = parseFloat(liftWeight);
    const key = exerciseKey(liftExercise);
    if (!key || !(sets > 0 && sets <= MAX_SETS) || !(reps > 0) || !(weight >= 0)) {
      showToast('Enter an exercise, sets, reps and weight', 'error');
      return null;
    }
    // Reuse the existing spelling so history and PRs stay on one exercise
    const name = exerciseNames.find((n) => exerciseKey(n) === key) ?? liftExercise.trim();
    return { exercise: name, setData: Array.from({ length: sets }, () => ({ reps, weight })) };
  }

  async function addLift() {
    const lift = readLiftForm();
    if (!lift) return;
    if (!(await updateWorkout({ lifts: [...(workout.lifts || []), lift] }))) return;
    resetLiftForm();
    loadExerciseNames();
  }

  // Adds the same sets as last time and opens them for editing
  async function repeatLastSets() {
    const { setData } = withSetData(exerciseHistory.lifts[0]);
    const key = exerciseKey(liftExercise);
    const exercise = exerciseNames.find((n) => exerciseKey(n) === key) ?? liftExercise.trim();
    const lifts = [...workout.lifts, { exercise, setData }];
    if (!(await updateWorkout({ lifts }))) return;
    resetLiftForm();
    openSetEditor(lifts.length - 1, setData);
  }

  function resetLiftForm() {
    setLiftExercise('');
    setLiftSets('');
    setLiftReps('');
    setLiftWeight('');
    setShowLiftForm(false);
    setExerciseHistory(null);
    setShowSuggestions(false);
  }

  // Reps and weight stay as text while editing. Parsing on every keystroke would
  // eat the decimal point in "52.5".
  function openSetEditor(index, setData = workout.lifts[index].setData) {
    setEditingLiftIdx(index);
    setEditSets(
      setData.map((set) => ({
        ...set,
        reps: set.reps ? String(set.reps) : '',
        weight: set.weight ? String(set.weight) : '',
      }))
    );
    setShowLiftForm(false);
  }

  async function saveSetEdits() {
    const setData = editSets.map((set) => ({
      ...set,
      reps: parseInt(set.reps) || 0,
      weight: parseFloat(set.weight) || 0,
    }));
    await updateWorkout({
      lifts: workout.lifts.map((lift, i) => (i === editingLiftIdx ? { ...lift, setData } : lift)),
    });
    closeSetEditor();
  }

  function closeSetEditor() {
    setEditingLiftIdx(null);
    setEditSets([]);
  }

  function updateSet(index, field, val) {
    setEditSets((sets) => sets.map((set, i) => (i === index ? { ...set, [field]: val } : set)));
  }

  function addSet() {
    setEditSets((sets) => {
      const lastSet = sets.filter((set) => !set.isWarmup).pop() ?? sets[sets.length - 1];
      return [
        ...sets,
        {
          reps: lastSet?.reps ?? '',
          weight: lastSet?.weight ?? '',
        },
      ];
    });
  }

  function addWarmupSet() {
    setEditSets((sets) => {
      const lastWarmup = sets.filter((set) => set.isWarmup).pop();
      return [
        {
          reps: lastWarmup?.reps ?? '',
          weight: lastWarmup?.weight ?? '',
          isWarmup: true,
        },
        ...sets,
      ];
    });
  }

  async function removeSet(index) {
    if (editSets.length === 1) {
      await removeLift(editingLiftIdx);
      closeSetEditor();
    } else {
      setEditSets((sets) => sets.filter((set, i) => i !== index));
    }
  }

  async function removeLift(index) {
    await updateWorkout({ lifts: workout.lifts.filter((lift, i) => i !== index) });
  }

  function handleCardioTypeInput(val) {
    setCardioType(val);
    if (val.length > 0) {
      const filtered = cardioTypes.filter((t) => t.toLowerCase().includes(val.toLowerCase()));
      setFilteredCardioTypes(filtered);
      setShowCardioSuggestions(filtered.length > 0);
    } else {
      setFilteredCardioTypes([]);
      setShowCardioSuggestions(false);
    }
  }

  function selectCardioType(type) {
    setCardioType(type);
    setShowCardioSuggestions(false);
    setFilteredCardioTypes([]);
  }

  // Turns the cardio inputs into an entry, or returns null if they don't make sense
  function readCardio({ type, duration, distance, calories }) {
    const minutes = parseInt(duration);
    if (!type.trim() || !(minutes > 0)) {
      showToast('Enter a type and duration', 'error');
      return null;
    }
    return {
      type: type.trim(),
      duration: minutes,
      distance: parseFloat(distance) || null,
      calories: parseInt(calories) || null,
    };
  }

  async function addCardio() {
    const entry = readCardio({
      type: cardioType,
      duration: cardioDuration,
      distance: cardioDistance,
      calories: cardioCalories,
    });
    if (!entry) return;
    if (!(await updateWorkout({ cardio: [...(workout.cardio || []), entry] }))) return;
    resetCardioForm();
    loadCardioTypes();
  }

  async function removeCardio(index) {
    cancelEditCardio();
    await updateWorkout({ cardio: workout.cardio.filter((entry, i) => i !== index) });
  }

  function startEditCardio(index) {
    const entry = workout.cardio[index];
    setEditingCardioIdx(index);
    setEditCardioData({
      type: entry.type,
      duration: String(entry.duration),
      distance: entry.distance != null ? String(entry.distance) : '',
      calories: entry.calories != null ? String(entry.calories) : '',
    });
  }

  async function saveEditCardio() {
    const edited = readCardio(editCardioData);
    if (!edited) return;
    await updateWorkout({
      cardio: workout.cardio.map((entry, i) => (i === editingCardioIdx ? edited : entry)),
    });
    cancelEditCardio();
    loadCardioTypes();
  }

  function cancelEditCardio() {
    setEditingCardioIdx(null);
    setEditCardioData(EMPTY_CARDIO);
  }

  function resetCardioForm() {
    setCardioType('');
    setCardioDuration('');
    setCardioDistance('');
    setCardioCalories('');
    setShowCardioForm(false);
    setFilteredCardioTypes([]);
    setShowCardioSuggestions(false);
  }

  // Checks are keyed by position so an exercise can appear twice in a template
  // Each exercise starts from the last time it was done, or from the template if
  // it's never been logged.
  async function openTemplate(template) {
    const logs = await getAllWorkoutLogs();
    const exercises = template.exercises.map((ex) => {
      const last = lastSets(logs, ex.exercise, date);
      return last
        ? { exercise: ex.exercise, setData: last.setData, lastDate: last.date }
        : withSetData(ex);
    });
    setActiveTemplate({ ...template, exercises });
    setTemplateChecks(Object.fromEntries(exercises.map((ex, i) => [i, true])));
  }

  async function applyTemplate() {
    const toAdd = activeTemplate.exercises.filter((ex, i) => templateChecks[i]).map(withSetData);
    if (!(await updateWorkout({ lifts: [...(workout.lifts || []), ...toAdd] }))) return;
    setShowTemplatePanel(false);
    setActiveTemplate(null);
  }

  async function handleSaveAsTemplate() {
    if (!saveTemplateName.trim() || workout.lifts.length === 0) return;
    await saveTemplate({
      name: saveTemplateName.trim(),
      exercises: workout.lifts.map(withSetData),
    });
    await loadTemplates();
    setSaveTemplateName('');
    setShowSaveTemplate(false);
  }

  async function handleDeleteTemplate(id) {
    await deleteTemplate(id);
    await loadTemplates();
    if (activeTemplate?.id === id) setActiveTemplate(null);
  }

  function addExerciseToNewTemplate() {
    const lift = readLiftForm();
    if (!lift) return;
    setNewTemplateExercises([...newTemplateExercises, lift]);
    resetLiftForm();
  }

  async function saveNewTemplate() {
    if (!newTemplateName.trim() || newTemplateExercises.length === 0) return;
    await saveTemplate({ name: newTemplateName.trim(), exercises: newTemplateExercises });
    await loadTemplates();
    setNewTemplateName('');
    setNewTemplateExercises([]);
    setShowNewTemplate(false);
  }

  function formatElapsed(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours > 0
      ? `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      : `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  async function startWorkout() {
    const startedAt = new Date().toISOString();
    const saved = await updateWorkout({
      startedAt,
      endedAt: undefined,
      durationMinutes: undefined,
    });
    if (!saved) return;
    localStorage.setItem('workoutTimerStart', JSON.stringify({ date, startedAt }));
    setTimerStart(startedAt);
    setTimerDate(date);
    setElapsedSec(0);
  }

  // The running timer can belong to a different day than the one on screen, like
  // when a session goes past midnight.
  async function finishTimer(changes) {
    if (timerDate === date) {
      if (!(await updateWorkout(changes))) return;
    } else {
      const log = await getWorkoutLog(timerDate);
      await saveWorkoutLog({ lifts: [], cardio: [], ...log, date: timerDate, ...changes });
    }
    localStorage.removeItem('workoutTimerStart');
    setTimerStart(null);
    setTimerDate(null);
    setElapsedSec(0);
  }

  function endWorkout() {
    // Measure from the start time. The on-screen counter lags after iOS suspends the app.
    const ms = Date.now() - new Date(timerStart).getTime();
    return finishTimer({
      endedAt: new Date().toISOString(),
      durationMinutes: Math.max(1, Math.round(ms / 60000)),
    });
  }

  function cancelTimer() {
    return finishTimer({ startedAt: undefined, endedAt: undefined, durationMinutes: undefined });
  }

  async function clearSession() {
    await updateWorkout({ startedAt: undefined, endedAt: undefined, durationMinutes: undefined });
  }

  async function saveManualTime() {
    const minutes = parseInt(manualMinutes);
    if (!(minutes > 0)) return;
    await updateWorkout({ durationMinutes: minutes });
    setShowManualTime(false);
    setManualMinutes('');
  }

  const isToday = date === localDateStr();
  const splitDays = SPLITS[settings.split]?.days || [];
  const filteredProgress = progressData
    .filter((ex) => ex.name.toLowerCase().includes(progressSearch.toLowerCase()))
    .sort((a, b) =>
      progressSort === 'recent'
        ? b.lastDate.localeCompare(a.lastDate)
        : progressSort === 'pr'
          ? b.pr - a.pr
          : a.name.localeCompare(b.name)
    );
  const anyTemplateChecked = Object.values(templateChecks).some(Boolean);

  return (
    <div className="page fitness-page">
      <div className="date-nav">
        <button className="date-btn" onClick={() => handleDateNav(-1)}>
          ‹
        </button>
        <div className="date-display">
          <span className="date-label">{isToday ? 'Today' : formatDateFull(date)}</span>
        </div>
        <button className="date-btn" onClick={() => handleDateNav(1)}>
          ›
        </button>
      </div>
      {timerStart && (timerDate === date || isToday) ? (
        <div
          className="card-hero session-card session-card--active"
          style={{
            '--i': 0,
          }}
        >
          <div className="session-card-top">
            <span
              className="card-label"
              style={{
                marginBottom: 0,
              }}
            >
              Active Workout
            </span>
            <span className="timer-dot" />
          </div>
          <div className="session-elapsed">{formatElapsed(elapsedSec)}</div>
          <div className="session-actions">
            <button
              className="btn-primary"
              style={{
                flex: 1,
              }}
              onClick={endWorkout}
            >
              End Workout
            </button>
            <button className="btn-delete" onClick={cancelTimer} title="Cancel timer">
              ×
            </button>
          </div>
        </div>
      ) : workout.durationMinutes && !showManualTime ? (
        <div
          className="card session-card session-card--done"
          style={{
            '--i': 0,
          }}
        >
          <div className="session-done-row">
            <div>
              <span
                className="card-label"
                style={{
                  marginBottom: 2,
                }}
              >
                Session Done
              </span>
              <span className="session-elapsed session-elapsed--done">
                {formatDuration(workout.durationMinutes)}
              </span>
            </div>
            <div className="session-done-actions">
              {isToday && (
                <button
                  className="btn-small"
                  onClick={() => {
                    setShowManualTime(true);
                    setManualMinutes(String(workout.durationMinutes));
                  }}
                >
                  Edit
                </button>
              )}
              <button className="btn-delete" onClick={clearSession} title="Clear session">
                ×
              </button>
            </div>
          </div>
        </div>
      ) : showManualTime ? (
        <div
          className="card session-card session-card--manual"
          style={{
            '--i': 0,
          }}
        >
          <span className="card-label">Log Session Time</span>
          <div className="session-manual-row">
            <input
              className="timer-manual-input"
              type="text"
              inputMode="numeric"
              placeholder="Minutes"
              value={manualMinutes === '0' ? '' : manualMinutes}
              onChange={(e) => setManualMinutes(e.target.value.replace(/\D/g, ''))}
            />
            <button
              className="btn-primary"
              style={{
                width: 'auto',
                padding: '12px 20px',
              }}
              onClick={saveManualTime}
            >
              Log
            </button>
            <button
              className="btn-secondary"
              style={{
                width: 'auto',
                padding: '12px 16px',
              }}
              onClick={() => {
                setShowManualTime(false);
                setManualMinutes('');
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : isToday ? (
        <div
          className="card session-card session-card--idle"
          style={{
            '--i': 0,
          }}
        >
          <span className="card-label">Ready to Train?</span>
          <div className="session-actions">
            <button
              className="btn-primary"
              style={{
                flex: 1,
              }}
              onClick={startWorkout}
            >
              Start Workout
            </button>
            <button
              className="btn-secondary"
              style={{
                flex: 1,
              }}
              onClick={() => setShowManualTime(true)}
            >
              + Log Time
            </button>
          </div>
        </div>
      ) : (
        <div
          className="card session-card session-card--past"
          style={{
            '--i': 0,
          }}
        >
          <div className="session-actions">
            <button
              className="btn-secondary"
              style={{
                flex: 1,
              }}
              onClick={() => setShowManualTime(true)}
            >
              Log Time
            </button>
          </div>
        </div>
      )}
      <div className="tab-row">
        <button
          className={`tab-btn ${section === 'lifts' ? 'active' : ''}`}
          onClick={() => setSection('lifts')}
        >
          Lifts
        </button>
        <button
          className={`tab-btn ${section === 'cardio' ? 'active' : ''}`}
          onClick={() => setSection('cardio')}
        >
          Cardio
        </button>
        <button
          className={`tab-btn ${section === 'progress' ? 'active' : ''}`}
          onClick={() => setSection('progress')}
        >
          Progress
        </button>
      </div>
      {settings.split !== 'none' && (
        <div className="split-day-row">
          {splitDays.map((day) => (
            <button
              key={day}
              className={`split-day-btn ${splitDay === day ? 'active' : ''}`}
              onClick={() => handleSplitDayChange(day)}
            >
              {day}
            </button>
          ))}
          <button
            className={`split-day-btn rest ${splitDay === 'Rest' ? 'active' : ''}`}
            onClick={() => handleSplitDayChange('Rest')}
          >
            Rest
          </button>
        </div>
      )}
      {section === 'lifts' && (
        <div className="section">
          {activeTemplate && (
            <div
              className="card"
              style={{
                '--i': 1,
                marginBottom: 14,
              }}
            >
              <div className="card-header-row">
                <button className="btn-small" onClick={() => setActiveTemplate(null)}>
                  ← Back
                </button>
                <span className="template-checklist-title">{activeTemplate.name}</span>
              </div>
              {activeTemplate.exercises.map((ex, i) => {
                return (
                  <div key={i} className="template-exercise-row">
                    <label className="custom-checkbox">
                      <input
                        type="checkbox"
                        checked={!!templateChecks[i]}
                        onChange={(e) =>
                          setTemplateChecks({
                            ...templateChecks,
                            [i]: e.target.checked,
                          })
                        }
                      />
                      <span className="custom-checkbox-box" />
                    </label>
                    <div className="template-exercise-info">
                      <div className="template-exercise-name">{ex.exercise}</div>
                      <div className="template-exercise-detail">
                        {formatLift(ex)}
                        {ex.lastDate && ` · from ${formatDate(ex.lastDate)}`}
                      </div>
                    </div>
                  </div>
                );
              })}
              <button
                className="btn-primary"
                style={{
                  marginTop: 14,
                }}
                onClick={applyTemplate}
                disabled={!anyTemplateChecked}
              >
                Add Selected to Workout
              </button>
            </div>
          )}
          {showNewTemplate && (
            <div
              className="card"
              style={{
                '--i': 1,
                marginBottom: 14,
              }}
            >
              <div className="card-header-row">
                <button
                  className="btn-small"
                  onClick={() => {
                    setShowNewTemplate(false);
                    setNewTemplateExercises([]);
                    setNewTemplateName('');
                  }}
                >
                  ← Back
                </button>
                <span
                  className="card-label"
                  style={{
                    marginBottom: 0,
                  }}
                >
                  New Template
                </span>
              </div>
              <input
                type="text"
                placeholder="Template name (e.g. Push Day)"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                style={{
                  marginBottom: 10,
                }}
              />
              {newTemplateExercises.length > 0 && (
                <div className="new-template-exercise-list">
                  {newTemplateExercises.map((ex, i) => {
                    return (
                      <div key={i} className="new-template-exercise-item">
                        {ex.exercise} — {formatPlan(ex)}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="input-group autocomplete-wrapper">
                <input
                  type="text"
                  placeholder="Exercise name"
                  value={liftExercise}
                  onChange={(e) => handleExerciseInput(e.target.value)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  onFocus={() => {
                    if (liftExercise && filteredNames.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                />
                {showSuggestions && (
                  <div className="suggestions" ref={suggestionsRef}>
                    {filteredNames.map((name) => (
                      <button
                        key={name}
                        className="suggestion-item"
                        onClick={() => selectSuggestion(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="form-row">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Sets"
                  value={liftSets}
                  onChange={(e) => setLiftSets(e.target.value.replace(/\D/g, ''))}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Reps"
                  value={liftReps}
                  onChange={(e) => setLiftReps(e.target.value.replace(/\D/g, ''))}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="lbs"
                  value={liftWeight}
                  onChange={(e) => setLiftWeight(e.target.value.replace(/[^\d.]/g, ''))}
                />
              </div>
              <div className="btn-row">
                <button
                  className="btn-secondary"
                  onClick={addExerciseToNewTemplate}
                  disabled={!liftExercise || !liftSets || !liftReps || !liftWeight}
                >
                  + Add Exercise
                </button>
                <button
                  className="btn-primary"
                  onClick={saveNewTemplate}
                  disabled={!newTemplateName.trim() || newTemplateExercises.length === 0}
                >
                  Save Template
                </button>
              </div>
            </div>
          )}
          {!activeTemplate &&
            !showNewTemplate &&
            workout.lifts.length === 0 &&
            splitDay !== 'Rest' && (
              <div
                className="card"
                style={{
                  '--i': 1,
                  marginBottom: 14,
                }}
              >
                <div className="card-header-row">
                  <span
                    className="card-label"
                    style={{
                      marginBottom: 0,
                    }}
                  >
                    Templates
                  </span>
                  <button className="btn-small" onClick={() => setShowNewTemplate(true)}>
                    + New
                  </button>
                </div>
                {templates.length === 0 ? (
                  <div className="templates-empty">
                    <p
                      style={{
                        color: 'var(--text-muted)',
                        fontWeight: 600,
                        margin: '0 0 4px',
                      }}
                    >
                      No templates yet
                    </p>
                    <p
                      className="display-sub"
                      style={{
                        marginBottom: 0,
                      }}
                    >
                      Save a workout or create one below
                    </p>
                  </div>
                ) : (
                  <div className="template-grid">
                    {templates.map((template) => (
                      <div
                        role="button"
                        tabIndex={0}
                        key={template.id}
                        className="template-tile"
                        onClick={() => openTemplate(template)}
                      >
                        <span className="template-tile-name">{template.name}</span>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span className="template-tile-count">
                            {countLabel(template.exercises.length)}
                          </span>
                          <button
                            className="btn-delete"
                            style={{
                              padding: '2px 6px',
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTemplate(template.id);
                            }}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          {!activeTemplate && !showNewTemplate && workout.lifts.length > 0 && (
            <div className="templates-secondary-bar">
              <button
                className="btn-small"
                onClick={() => {
                  setShowTemplatePanel(!showTemplatePanel);
                  setActiveTemplate(null);
                  setShowNewTemplate(false);
                }}
              >
                {showTemplatePanel ? 'Close Templates' : 'Templates'}
              </button>
              {!showSaveTemplate && (
                <button className="btn-small" onClick={() => setShowSaveTemplate(true)}>
                  Save as Template
                </button>
              )}
            </div>
          )}
          {!activeTemplate && !showNewTemplate && workout.lifts.length > 0 && showTemplatePanel && (
            <div
              className="card"
              style={{
                '--i': 1,
                marginBottom: 14,
                padding: '14px 16px',
              }}
            >
              <div className="template-grid">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    className="template-tile"
                    onClick={() => {
                      openTemplate(template);
                      setShowTemplatePanel(false);
                    }}
                  >
                    <span className="template-tile-name">{template.name}</span>
                    <span className="template-tile-count">
                      {countLabel(template.exercises.length)}
                    </span>
                  </button>
                ))}
              </div>
              <button
                className="btn-small"
                style={{
                  marginTop: 10,
                  width: '100%',
                }}
                onClick={() => {
                  setShowNewTemplate(true);
                  setShowTemplatePanel(false);
                }}
              >
                + New Template
              </button>
            </div>
          )}
          {showSaveTemplate && (
            <div className="form-card">
              <input
                type="text"
                placeholder="Template name (e.g. Push Day)"
                value={saveTemplateName}
                onChange={(e) => setSaveTemplateName(e.target.value)}
              />
              <div className="btn-row">
                <button
                  className="btn-primary"
                  onClick={handleSaveAsTemplate}
                  disabled={!saveTemplateName.trim()}
                >
                  Save
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowSaveTemplate(false);
                    setSaveTemplateName('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {workout.lifts.length === 0 && splitDay === 'Rest' && (
            <div className="rest-day-banner">
              <span>Rest Day</span>
              <span className="empty-state-hint">Recovery is part of the program</span>
            </div>
          )}
          {workout.lifts.length > 0 && (
            <div className="lift-log-list">
              {workout.lifts.map((lift, i) => (
                <div
                  key={i}
                  className="card-stat lift-log-card"
                  style={{
                    '--i': i + 2,
                  }}
                >
                  <div className="lift-log-header">
                    <span className="lift-log-name">{lift.exercise}</span>
                    <button className="btn-delete" onClick={() => removeLift(i)}>
                      ×
                    </button>
                  </div>
                  <div className="lift-log-summary">
                    {lift.setData
                      ? (() => {
                          const warmupCount = lift.setData.filter((set) => set.isWarmup).length;
                          const workingCount = lift.setData.length - warmupCount;
                          return warmupCount > 0 && workingCount > 0
                            ? `${warmupCount}W + ${workingCount} set${workingCount !== 1 ? 's' : ''}`
                            : warmupCount > 0
                              ? `${warmupCount} warmup set${warmupCount !== 1 ? 's' : ''}`
                              : `${lift.setData.length} set${lift.setData.length !== 1 ? 's' : ''}`;
                        })()
                      : `${lift.sets} × ${lift.reps} @ ${lift.weight} lbs`}
                  </div>
                  <div className="lift-log-detail">{formatLift(lift)}</div>
                  {lift.setData && (
                    <button className="lift-log-edit-btn" onClick={() => openSetEditor(i)}>
                      Edit Sets
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {!showLiftForm && !showNewTemplate && !activeTemplate && splitDay !== 'Rest' && (
            <button className="add-exercise-trigger" onClick={() => setShowLiftForm(true)}>
              + Add Exercise
            </button>
          )}
          {showLiftForm && (
            <div className="form-card">
              <div className="input-group autocomplete-wrapper">
                <input
                  type="text"
                  placeholder="Exercise name"
                  value={liftExercise}
                  onChange={(e) => handleExerciseInput(e.target.value)}
                  onBlur={() => {
                    setTimeout(() => setShowSuggestions(false), 200);
                    if (liftExercise) {
                      lookupHistory(liftExercise);
                    }
                  }}
                  onFocus={() => {
                    if (liftExercise && filteredNames.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                />
                {showSuggestions && (
                  <div className="suggestions" ref={suggestionsRef}>
                    {filteredNames.map((name) => (
                      <button
                        key={name}
                        className="suggestion-item"
                        onClick={() => selectSuggestion(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {exerciseHistory && exerciseKey(historyExercise) === exerciseKey(liftExercise) && (
                <div className="history-hint">
                  Last time ({formatDate(exerciseHistory.date)}):{' '}
                  {exerciseHistory.lifts.map((lift, i) => (
                    <span key={i}>
                      {formatLift(lift)}
                      {i < exerciseHistory.lifts.length - 1 ? ', ' : ''}
                    </span>
                  ))}
                  <button className="btn-small use-sets-btn" onClick={repeatLastSets}>
                    Use these sets
                  </button>
                </div>
              )}
              <div className="form-row">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Sets"
                  value={liftSets}
                  onChange={(e) => setLiftSets(e.target.value.replace(/\D/g, ''))}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Reps"
                  value={liftReps}
                  onChange={(e) => setLiftReps(e.target.value.replace(/\D/g, ''))}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Weight (lbs)"
                  value={liftWeight}
                  onChange={(e) => setLiftWeight(e.target.value.replace(/[^\d.]/g, ''))}
                />
              </div>
              <div className="btn-row">
                <button className="btn-primary" onClick={addLift}>
                  Log Lift
                </button>
                <button
                  className="btn-secondary"
                  style={{
                    width: 'auto',
                    padding: '12px 16px',
                  }}
                  onClick={resetLiftForm}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {section === 'cardio' && (
        <div className="section">
          {workout.cardio && workout.cardio.length > 0 && (
            <div className="lift-log-list">
              {workout.cardio.map((entry, i) => {
                const isEditing = editingCardioIdx === i;
                return (
                  <div
                    key={i}
                    className="card-stat cardio-log-card"
                    style={{
                      '--stat-color': 'var(--success)',
                      '--i': i,
                    }}
                  >
                    <div className="lift-log-header">
                      <span className="lift-log-name">{entry.type}</span>
                      <div
                        style={{
                          display: 'flex',
                          gap: 4,
                          alignItems: 'center',
                        }}
                      >
                        <button
                          className="btn-small"
                          onClick={() => (isEditing ? cancelEditCardio() : startEditCardio(i))}
                        >
                          {isEditing ? 'Done' : 'Edit'}
                        </button>
                        <button className="btn-delete" onClick={() => removeCardio(i)}>
                          ×
                        </button>
                      </div>
                    </div>
                    <div className="cardio-stat-chips">
                      <span className="cardio-stat-chip">{entry.duration} min</span>
                      {entry.distance && (
                        <span className="cardio-stat-chip">{entry.distance} mi</span>
                      )}
                      {entry.calories && (
                        <span className="cardio-stat-chip">{entry.calories} cal</span>
                      )}
                    </div>
                    {isEditing && (
                      <div className="food-edit-panel">
                        <div
                          className="edit-field"
                          style={{
                            width: '100%',
                          }}
                        >
                          <span className="edit-field-label">Type</span>
                          <input
                            type="text"
                            value={editCardioData.type}
                            onChange={(e) =>
                              setEditCardioData((prev) => ({
                                ...prev,
                                type: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="macro-edit-grid">
                          <div className="edit-field">
                            <span className="edit-field-label">Duration (min)</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={editCardioData.duration}
                              onChange={(e) =>
                                setEditCardioData((prev) => ({
                                  ...prev,
                                  duration: e.target.value.replace(/\D/g, ''),
                                }))
                              }
                            />
                          </div>
                          <div className="edit-field">
                            <span className="edit-field-label">Distance (mi)</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={editCardioData.distance}
                              onChange={(e) =>
                                setEditCardioData((prev) => ({
                                  ...prev,
                                  distance: e.target.value.replace(/[^\d.]/g, ''),
                                }))
                              }
                            />
                          </div>
                          <div className="edit-field">
                            <span className="edit-field-label">Calories</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={editCardioData.calories}
                              onChange={(e) =>
                                setEditCardioData((prev) => ({
                                  ...prev,
                                  calories: e.target.value.replace(/\D/g, ''),
                                }))
                              }
                            />
                          </div>
                        </div>
                        <div className="lift-edit-actions">
                          <button className="btn-primary" onClick={saveEditCardio}>
                            Save
                          </button>
                          <button className="btn-secondary" onClick={cancelEditCardio}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!showCardioForm && (
            <button className="add-exercise-trigger" onClick={() => setShowCardioForm(true)}>
              + Add Cardio
            </button>
          )}
          {showCardioForm && (
            <div className="form-card">
              <div className="input-group autocomplete-wrapper">
                <input
                  type="text"
                  placeholder="Type (running, cycling, etc)"
                  value={cardioType}
                  onChange={(e) => handleCardioTypeInput(e.target.value)}
                  onBlur={() => setTimeout(() => setShowCardioSuggestions(false), 200)}
                  onFocus={() => {
                    if (cardioType && filteredCardioTypes.length > 0) {
                      setShowCardioSuggestions(true);
                    }
                  }}
                />
                {showCardioSuggestions && (
                  <div className="suggestions" ref={cardioSuggestionsRef}>
                    {filteredCardioTypes.map((type) => (
                      <button
                        key={type}
                        className="suggestion-item"
                        onClick={() => selectCardioType(type)}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="form-row">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="min"
                  value={cardioDuration === '0' ? '' : cardioDuration}
                  onChange={(e) => setCardioDuration(e.target.value.replace(/\D/g, ''))}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="mi"
                  value={cardioDistance === '0' ? '' : cardioDistance}
                  onChange={(e) => setCardioDistance(e.target.value.replace(/[^\d.]/g, ''))}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="cal"
                  value={cardioCalories === '0' ? '' : cardioCalories}
                  onChange={(e) => setCardioCalories(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <div className="btn-row">
                <button className="btn-primary" onClick={addCardio}>
                  Log Cardio
                </button>
                <button
                  className="btn-secondary"
                  style={{
                    width: 'auto',
                    padding: '12px 16px',
                  }}
                  onClick={resetCardioForm}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {section === 'progress' && (
        <div className="section">
          <div
            className="card compact"
            style={{
              '--i': 0,
              marginBottom: 14,
            }}
          >
            <input
              type="text"
              placeholder="Filter exercises…"
              value={progressSearch}
              onChange={(e) => setProgressSearch(e.target.value)}
              style={{
                marginBottom: 10,
              }}
            />
            <div className="progress-controls">
              <div className="progress-sort-pills">
                {[
                  ['alpha', 'A–Z'],
                  ['recent', 'Recent'],
                  ['pr', 'PR ↓'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    className={`sort-pill${progressSort === key ? ' active' : ''}`}
                    onClick={() => setProgressSort(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                className={`sort-pill${groupByMuscle ? ' active' : ''}`}
                onClick={() => setGroupByMuscle((prev) => !prev)}
              >
                Grouped
              </button>
            </div>
          </div>
          {loadingProgress ? (
            <div className="empty-state">Loading…</div>
          ) : filteredProgress.length === 0 ? (
            <div className="empty-state">
              <span>{progressData.length === 0 ? 'No lift data yet' : 'No exercises match'}</span>
              {progressData.length === 0 && (
                <span className="empty-state-hint">Log lifts to see progress here</span>
              )}
            </div>
          ) : (
            (() => {
              const renderExerciseCard = (ex) => {
                const lastWeight = ex.sparklineData[ex.sparklineData.length - 1].value;
                const delta =
                  ex.prevSessionWeight !== null
                    ? roundWeight(lastWeight - ex.prevSessionWeight)
                    : null;
                const trendClass =
                  delta === null ? 'neutral' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral';
                const isExpanded = expandedExercise === ex.name;
                return (
                  <div
                    key={ex.name}
                    className={`card-stat progress-exercise-card${isExpanded ? ' expanded' : ''}`}
                    onClick={() => handleToggleExercise(ex.name)}
                    style={{
                      '--i': 0,
                      marginBottom: 10,
                    }}
                  >
                    <div className="progress-card-header">
                      <span className="progress-exercise-name">{ex.name}</span>
                      <span className="pr-last-date">Last: {formatDate(ex.lastDate)}</span>
                    </div>
                    <div className="progress-pr-row">
                      <div>
                        <span
                          className="card-label"
                          style={{
                            marginBottom: 2,
                          }}
                        >
                          PR
                        </span>
                        <span className="pr-value">
                          {ex.pr} <span className="pr-unit">lbs</span>
                        </span>
                      </div>
                      {delta !== null && delta !== 0 && (
                        <span className={`pr-trend ${trendClass}`}>
                          <span className="arrow-icon">{delta > 0 ? '↑' : '↓'}</span>
                          {delta > 0 ? ` +${delta} lbs` : ` ${delta} lbs`}
                        </span>
                      )}
                    </div>
                    {ex.sparklineData.length > 1 && (
                      <Sparkline
                        data={ex.sparklineData}
                        width={280}
                        height={48}
                        color="var(--accent)"
                      />
                    )}
                    {isExpanded && (
                      <div className="exercise-history-panel">
                        {loadingExpandHistory ? (
                          <div
                            className="empty-state"
                            style={{
                              padding: '12px 0',
                            }}
                          >
                            Loading…
                          </div>
                        ) : expandedHistory.length === 0 ? (
                          <div
                            className="empty-state"
                            style={{
                              padding: '12px 0',
                            }}
                          >
                            No history found
                          </div>
                        ) : (
                          expandedHistory.slice(0, 10).map((session) => {
                            const totalVolume = session.lifts.reduce(
                              (sum, lift) => sum + getLiftVolume(lift),
                              0
                            );
                            return (
                              <div key={session.date} className="exercise-history-row">
                                <span className="exercise-history-date">
                                  {formatDate(session.date)}
                                </span>
                                <span className="exercise-history-sets">
                                  {session.lifts.map((lift) => formatLift(lift)).join('  ·  ')}
                                </span>
                                {totalVolume > 0 && (
                                  <span className="exercise-history-vol">
                                    {Math.round(totalVolume).toLocaleString()} lbs
                                  </span>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              };
              if (!groupByMuscle) return filteredProgress.map(renderExerciseCard);
              const groups = {};
              filteredProgress.forEach((ex) => {
                const group = getMuscleGroup(ex.name);
                if (!groups[group]) {
                  groups[group] = [];
                }
                groups[group].push(ex);
              });
              return MUSCLE_GROUP_ORDER.filter((group) => {
                return groups[group]?.length > 0;
              }).map((group) => (
                <div key={group}>
                  <div className="progress-group-header">{group}</div>
                  {groups[group].map(renderExerciseCard)}
                </div>
              ));
            })()
          )}
        </div>
      )}
      {editingLiftIdx !== null &&
        workout.lifts[editingLiftIdx]?.setData &&
        createPortal(
          <div className="sets-modal-overlay" onClick={closeSetEditor}>
            <div className="sets-modal" onClick={(e) => e.stopPropagation()}>
              <div className="sets-modal-inner">
                <div className="sets-modal-header">
                  <span className="sets-modal-title">{workout.lifts[editingLiftIdx].exercise}</span>
                  <button className="btn-primary sets-modal-done" onClick={saveSetEdits}>
                    Done
                  </button>
                </div>
                <button className="add-warmup-btn" onClick={addWarmupSet}>
                  + Add Warmup Set
                </button>
                {(() => {
                  const warmupIdxs = editSets.reduce(
                    (acc, set, i) => (set.isWarmup ? [...acc, i] : acc),
                    []
                  );
                  const workingIdxs = editSets.reduce(
                    (acc, set, i) => (set.isWarmup ? acc : [...acc, i]),
                    []
                  );
                  const renderSetRow = (i, label, isWarmup) => (
                    <div key={i} className={`modal-set-row${isWarmup ? ' warmup-set-row' : ''}`}>
                      <span className={`modal-set-label${isWarmup ? ' warmup-label' : ''}`}>
                        {label}
                      </span>
                      <div className="edit-field">
                        <span className="edit-field-label">Reps</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editSets[i].reps}
                          onChange={(e) => updateSet(i, 'reps', e.target.value.replace(/\D/g, ''))}
                        />
                      </div>
                      <div className="edit-field">
                        <span className="edit-field-label">Weight (lbs)</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editSets[i].weight}
                          onChange={(e) =>
                            updateSet(i, 'weight', e.target.value.replace(/[^\d.]/g, ''))
                          }
                        />
                      </div>
                      <button className="btn-delete" onClick={() => removeSet(i)}>
                        ×
                      </button>
                    </div>
                  );
                  return (
                    <>
                      {warmupIdxs.map((idx) => renderSetRow(idx, 'Warmup', true))}
                      {warmupIdxs.length > 0 && workingIdxs.length > 0 && (
                        <div className="modal-set-divider" />
                      )}
                      {workingIdxs.map((idx, n) => renderSetRow(idx, `Set ${n + 1}`, false))}
                    </>
                  );
                })()}
                <button className="add-set-btn" onClick={addSet}>
                  + Add Set
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
