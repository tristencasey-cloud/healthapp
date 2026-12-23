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
import { localDateStr, formatDateFull, formatDate } from '../utils/helpers';

const SPLITS = {
  none: {
    label: 'No Split',
    days: [],
  },
  ppl: {
    label: 'Push / Pull / Legs',
    days: ['Push', 'Pull', 'Legs'],
  },
  upper_lower: {
    label: 'Upper / Lower',
    days: ['Upper', 'Lower'],
  },
  bro: {
    label: 'Bro Split',
    days: ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs'],
  },
};

const MUSCLE_GROUP_KEYWORDS = {
  Chest: ['bench', 'chest', 'fly', 'pec', 'push-up', 'pushup', 'dip'],
  Back: ['row', 'lat', 'pull-up', 'pullup', 'pull up', 'deadlift', 'back', 'face pull'],
  Shoulders: ['shoulder', 'overhead', 'lateral', 'front raise', 'shrug', 'arnold'],
  Arms: ['curl', 'tricep', 'bicep', 'hammer', 'extension', 'pushdown', 'skull'],
  Legs: ['squat', 'lunge', 'leg press', 'calf', 'hamstring', 'quad', 'glute', 'hip thrust', 'rdl'],
  Core: ['plank', 'crunch', 'ab ', 'sit-up', 'situp', 'russian twist'],
};

const MUSCLE_GROUP_ORDER = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'];

function getMuscleGroup(name) {
  const lower = name.toLowerCase();
  for (const [group, keywords] of Object.entries(MUSCLE_GROUP_KEYWORDS))
    if (keywords.some((t) => lower.includes(t))) return group;
  return 'Other';
}

export default function Fitness() {
  const [date, setDate] = useState(localDateStr());
  const [workout, setWorkout] = useState({
    date: localDateStr(),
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
  const [editCardioData, setEditCardioData] = useState({
    type: '',
    duration: '',
    distance: '',
    calories: '',
  });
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
    loadWorkout(date);
    loadExerciseNames();
    loadCardioTypes();
    loadTemplates();
    setSettings(getSettings());
    setShowManualTime(false);
    setManualMinutes('');
    const savedTimer = localStorage.getItem('workoutTimerStart');
    if (savedTimer) {
      const timer = JSON.parse(savedTimer);
      setTimerStart(timer.startedAt);
      setTimerDate(timer.date);
      setElapsedSec(Math.floor((Date.now() - new Date(timer.startedAt).getTime()) / 1000));
    } else {
      setTimerStart(null);
      setTimerDate(null);
      setElapsedSec(0);
    }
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

  async function loadWorkout(d) {
    const loaded = (await getWorkoutLog(d)) || {
      date: d,
      lifts: [],
      cardio: [],
    };
    setWorkout(loaded);
    setSplitDay(loaded.splitDay || null);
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

  function getMaxWeight(lift) {
    if (lift.setData) {
      if (lift.setData.length === 0) return lift.weight ?? 0;
      const workingSets = lift.setData.filter((set) => !set.isWarmup);
      const countedSets = workingSets.length > 0 ? workingSets : lift.setData;
      return Math.max(...countedSets.map((set) => set.weight));
    }
    return lift.weight;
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
      const exerciseMap = {};
      allLogs.forEach((log) => {
        (log.lifts || []).forEach((lift) => {
          if (!lift.exercise) return;
          const maxWeight = getMaxWeight(lift);
          if (maxWeight == null || isNaN(maxWeight)) return;
          if (!exerciseMap[lift.exercise]) {
            exerciseMap[lift.exercise] = {};
          }
          const cur = exerciseMap[lift.exercise][log.date];
          if (cur === undefined || maxWeight > cur) {
            exerciseMap[lift.exercise][log.date] = maxWeight;
          }
        });
      });
      const result = Object.keys(exerciseMap)
        .sort()
        .map((name) => {
          const dateMap = exerciseMap[name];
          const sortedDates = Object.keys(dateMap).sort();
          const sparklineData = sortedDates.map((d) => ({
            date: d,
            value: dateMap[d],
          }));
          const pr = Math.max(...sparklineData.map((p) => p.value));
          const lastDate = sortedDates[sortedDates.length - 1];
          const prevSessionWeight =
            sortedDates.length >= 2 ? dateMap[sortedDates[sortedDates.length - 2]] : null;
          return {
            name,
            pr,
            prevSessionWeight,
            sparklineData,
            lastDate,
          };
        });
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
    setSplitDay(next);
    const updated = {
      ...workout,
      splitDay: next || undefined,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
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
    if (history.length > 0) {
      setExerciseHistory(history[0]);
      setHistoryExercise(name);
    } else {
      setExerciseHistory(null);
    }
  }

  async function addLift() {
    if (!liftExercise || !liftSets || !liftReps || !liftWeight) return;
    const newLift = {
      exercise: liftExercise,
      setData: Array.from(
        {
          length: parseInt(liftSets),
        },
        () => ({
          reps: parseInt(liftReps),
          weight: parseFloat(liftWeight),
        })
      ),
    };
    const updated = {
      ...workout,
      date,
      lifts: [...(workout.lifts || []), newLift],
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
    resetLiftForm();
    loadExerciseNames();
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

  function openSetEditor(index) {
    setEditingLiftIdx(index);
    setEditSets(
      workout.lifts[index].setData.map((set) => ({
        ...set,
      }))
    );
    setShowLiftForm(false);
  }

  async function saveSetEdits() {
    const lifts = workout.lifts.map((lift, i) =>
      i === editingLiftIdx
        ? {
            ...lift,
            setData: editSets,
          }
        : lift
    );
    const updated = {
      ...workout,
      lifts,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
    setEditingLiftIdx(null);
    setEditSets([]);
  }

  function closeSetEditor() {
    setEditingLiftIdx(null);
    setEditSets([]);
  }

  function updateSet(index, field, val) {
    setEditSets((sets) =>
      sets.map((set, i) =>
        i === index
          ? {
              ...set,
              [field]: field === 'reps' ? parseInt(val) || 0 : parseFloat(val) || 0,
            }
          : set
      )
    );
  }

  function addSet() {
    setEditSets((sets) => {
      const lastSet = sets.filter((set) => !set.isWarmup).pop() ?? sets[sets.length - 1];
      return [
        ...sets,
        {
          reps: lastSet?.reps ?? 0,
          weight: lastSet?.weight ?? 0,
        },
      ];
    });
  }

  function addWarmupSet() {
    setEditSets((sets) => {
      const lastWarmup = sets.filter((set) => set.isWarmup).pop();
      return [
        {
          reps: lastWarmup?.reps ?? 0,
          weight: lastWarmup?.weight ?? 0,
          isWarmup: true,
        },
        ...sets,
      ];
    });
  }

  async function removeSet(index) {
    if (editSets.length === 1) {
      const lifts = workout.lifts.filter((lift, i) => i !== editingLiftIdx);
      const updated = {
        ...workout,
        lifts,
      };
      await saveWorkoutLog(updated);
      setWorkout(updated);
      closeSetEditor();
    } else {
      setEditSets((sets) => sets.filter((set, i) => i !== index));
    }
  }

  async function removeLift(index) {
    const lifts = [...workout.lifts];
    lifts.splice(index, 1);
    const updated = {
      ...workout,
      lifts,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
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

  async function addCardio() {
    if (!cardioType || !cardioDuration) return;
    const newCardio = {
      type: cardioType,
      duration: parseInt(cardioDuration),
      distance: cardioDistance ? parseFloat(cardioDistance) : null,
      calories: cardioCalories ? parseInt(cardioCalories) : null,
    };
    const updated = {
      ...workout,
      date,
      cardio: [...(workout.cardio || []), newCardio],
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
    resetCardioForm();
    loadCardioTypes();
  }

  async function removeCardio(index) {
    if (editingCardioIdx === index) {
      setEditingCardioIdx(null);
      setEditCardioData({
        type: '',
        duration: '',
        distance: '',
        calories: '',
      });
    }
    const cardio = [...workout.cardio];
    cardio.splice(index, 1);
    const updated = {
      ...workout,
      cardio,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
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
    const cardio = workout.cardio.map((entry, i) =>
      i === editingCardioIdx
        ? {
            type: editCardioData.type,
            duration: parseInt(editCardioData.duration) || 0,
            distance: editCardioData.distance ? parseFloat(editCardioData.distance) : null,
            calories: editCardioData.calories ? parseInt(editCardioData.calories) : null,
          }
        : entry
    );
    const updated = {
      ...workout,
      cardio,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
    setEditingCardioIdx(null);
    setEditCardioData({
      type: '',
      duration: '',
      distance: '',
      calories: '',
    });
  }

  function cancelEditCardio() {
    setEditingCardioIdx(null);
    setEditCardioData({
      type: '',
      duration: '',
      distance: '',
      calories: '',
    });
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

  function openTemplate(template) {
    setActiveTemplate(template);
    const checks = {};
    template.exercises.forEach((ex) => {
      checks[ex.exercise] = true;
    });
    setTemplateChecks(checks);
  }

  async function applyTemplate() {
    const toAdd = activeTemplate.exercises
      .filter((ex) => templateChecks[ex.exercise])
      .map((ex) => ({
        exercise: ex.exercise,
        setData:
          ex.setData ??
          Array.from(
            {
              length: ex.sets,
            },
            () => ({
              reps: ex.reps,
              weight: ex.weight,
            })
          ),
      }));
    const updated = {
      ...workout,
      date,
      lifts: [...(workout.lifts || []), ...toAdd],
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
    setShowTemplatePanel(false);
    setActiveTemplate(null);
  }

  async function handleSaveAsTemplate() {
    if (!(!saveTemplateName.trim() || workout.lifts.length === 0)) {
      await saveTemplate({
        name: saveTemplateName.trim(),
        exercises: workout.lifts.map((lift) => ({
          exercise: lift.exercise,
          setData:
            lift.setData ??
            Array.from(
              {
                length: lift.sets,
              },
              () => ({
                reps: lift.reps,
                weight: lift.weight,
              })
            ),
        })),
      });
      await loadTemplates();
      setSaveTemplateName('');
      setShowSaveTemplate(false);
    }
  }

  async function handleDeleteTemplate(id) {
    await deleteTemplate(id);
    await loadTemplates();
    if (activeTemplate?.id === id) {
      setActiveTemplate(null);
    }
  }

  function addExerciseToNewTemplate() {
    if (!(!liftExercise || !liftSets || !liftReps || !liftWeight)) {
      setNewTemplateExercises([
        ...newTemplateExercises,
        {
          exercise: liftExercise,
          setData: Array.from(
            {
              length: parseInt(liftSets),
            },
            () => ({
              reps: parseInt(liftReps),
              weight: parseFloat(liftWeight),
            })
          ),
        },
      ]);
      setLiftExercise('');
      setLiftSets('');
      setLiftReps('');
      setLiftWeight('');
      setShowSuggestions(false);
    }
  }

  async function saveNewTemplate() {
    if (!(!newTemplateName.trim() || newTemplateExercises.length === 0)) {
      await saveTemplate({
        name: newTemplateName.trim(),
        exercises: newTemplateExercises,
      });
      await loadTemplates();
      setNewTemplateName('');
      setNewTemplateExercises([]);
      setShowNewTemplate(false);
    }
  }

  function formatElapsed(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours > 0
      ? `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      : `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  function formatDuration(minutes) {
    return minutes
      ? minutes >= 60
        ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
        : `${minutes}m`
      : '';
  }

  async function startWorkout() {
    const now = new Date().toISOString();
    setTimerStart(now);
    setTimerDate(date);
    setElapsedSec(0);
    localStorage.setItem(
      'workoutTimerStart',
      JSON.stringify({
        date,
        startedAt: now,
      })
    );
    const updated = {
      ...workout,
      startedAt: now,
      endedAt: undefined,
      durationMinutes: undefined,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
  }

  async function endWorkout() {
    const now = new Date().toISOString();
    const minutes = Math.max(1, Math.round(elapsedSec / 60));
    const savedTimer = localStorage.getItem('workoutTimerStart');
    const sessionDate = savedTimer ? JSON.parse(savedTimer).date : date;
    const updated = {
      ...(sessionDate === date
        ? workout
        : (await getWorkoutLog(sessionDate)) || {
            date: sessionDate,
            lifts: [],
            cardio: [],
          }),
      endedAt: now,
      durationMinutes: minutes,
    };
    await saveWorkoutLog(updated);
    if (sessionDate === date) {
      setWorkout(updated);
    }
    setTimerStart(null);
    setTimerDate(null);
    localStorage.removeItem('workoutTimerStart');
  }

  async function clearSession() {
    const savedTimer = localStorage.getItem('workoutTimerStart');
    const sessionDate = savedTimer ? JSON.parse(savedTimer).date : date;
    setTimerStart(null);
    setTimerDate(null);
    setElapsedSec(0);
    setShowManualTime(false);
    setManualMinutes('');
    localStorage.removeItem('workoutTimerStart');
    const updated = {
      ...(sessionDate === date
        ? workout
        : (await getWorkoutLog(sessionDate)) || {
            date: sessionDate,
            lifts: [],
            cardio: [],
          }),
      startedAt: undefined,
      endedAt: undefined,
      durationMinutes: undefined,
    };
    await saveWorkoutLog(updated);
    if (sessionDate === date) {
      setWorkout(updated);
    }
  }

  async function saveManualTime() {
    const minutes = parseInt(manualMinutes);
    if (!minutes || minutes <= 0) return;
    const updated = {
      ...workout,
      durationMinutes: minutes,
    };
    await saveWorkoutLog(updated);
    setWorkout(updated);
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
      {timerStart && timerDate === date ? (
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
            <button className="btn-delete" onClick={clearSession} title="Cancel timer">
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
              {activeTemplate.exercises.map((ex) => {
                return (
                  <div key={ex.exercise} className="template-exercise-row">
                    <label className="custom-checkbox">
                      <input
                        type="checkbox"
                        checked={!!templateChecks[ex.exercise]}
                        onChange={(e) =>
                          setTemplateChecks({
                            ...templateChecks,
                            [ex.exercise]: e.target.checked,
                          })
                        }
                      />
                      <span className="custom-checkbox-box" />
                    </label>
                    <div className="template-exercise-info">
                      <div className="template-exercise-name">{ex.exercise}</div>
                      <div className="template-exercise-detail">
                        {ex.setData?.length ?? ex.sets} × {ex.setData?.[0]?.reps ?? ex.reps} @{' '}
                        {ex.setData?.[0]?.weight ?? ex.weight} lbs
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
                        {ex.exercise} — {ex.setData?.length ?? ex.sets}×
                        {ex.setData?.[0]?.reps ?? ex.reps} @ {ex.setData?.[0]?.weight ?? ex.weight}{' '}
                        lbs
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
                      <button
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
                            {template.exercises.length} exercises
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
                      </button>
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
                      {template.exercises.length} exercises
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
              {exerciseHistory && historyExercise.toLowerCase() === liftExercise.toLowerCase() && (
                <div className="history-hint">
                  Last time ({exerciseHistory.date}):{' '}
                  {exerciseHistory.lifts.map((lift, i) => (
                    <span key={i}>
                      {formatLift(lift)}
                      {i < exerciseHistory.lifts.length - 1 ? ', ' : ''}
                    </span>
                  ))}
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
                  ex.prevSessionWeight !== null ? lastWeight - ex.prevSessionWeight : null;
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
                              (sum, lift) =>
                                lift.setData
                                  ? sum +
                                    lift.setData.reduce(
                                      (setSum, set) => setSum + (set.reps || 0) * (set.weight || 0),
                                      0
                                    )
                                  : sum + (lift.sets || 0) * (lift.reps || 0) * (lift.weight || 0),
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
                          value={editSets[i].reps === 0 ? '' : String(editSets[i].reps)}
                          onChange={(e) => updateSet(i, 'reps', e.target.value.replace(/\D/g, ''))}
                        />
                      </div>
                      <div className="edit-field">
                        <span className="edit-field-label">Weight (lbs)</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editSets[i].weight === 0 ? '' : String(editSets[i].weight)}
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
