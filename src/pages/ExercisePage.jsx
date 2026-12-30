import { useState } from 'react';
import Card from '../components/Card';
import MuscleEditor from '../components/MuscleEditor';
import PageHeader from '../components/PageHeader';
import Pills from '../components/Pills';
import StrengthChart from '../components/StrengthChart';
import BarChart from '../components/charts/BarChart';
import Readout from '../components/charts/Readout';
import { useSettings } from '../settings';
import { useExercises, useHistory } from '../useHistory';
import { short, whole } from '../utils/format';
import { daysAgo, formatDate, formatDateFull } from '../utils/helpers';
import { describeSets } from '../utils/workouts';
import { RANGES, dayNumber, rangeLabel, rangeStart } from '../utils/ranges';
import { findRecords, projectGoal, repBests } from '../utils/strength';

export default function ExercisePage({ exercise: key, onClose }) {
  const history = useHistory();
  const exercise = useExercises(history).find((e) => e.key === key);
  const [range, setRange] = useState('3m');

  return (
    <div className="page">
      <PageHeader title={exercise?.name || (history ? 'Exercise' : '')} onClose={onClose} />
      {history && !exercise && (
        <p className="chart-empty">Log a working set with at least one rep to see this page.</p>
      )}
      {exercise && (
        <>
          <MuscleEditor exercise={exercise} />
          <Pills options={RANGES} value={range} onChange={setRange} className="range-pills" />
          <StrengthCard exercise={exercise} range={range} />
          {exercise.weighted && <RepBests exercise={exercise} />}
          {exercise.weighted && <VolumeCard exercise={exercise} range={range} />}
          <Sessions exercise={exercise} />
        </>
      )}
    </div>
  );
}

function goalMessage(result) {
  if (result.reached) return 'You already hit this one. Time for a bigger number.';
  if (result.reason === 'few') return 'Log it a few more times over 3 weeks to get a date.';
  if (result.reason === 'flat') return 'No date yet. Your last 3 months are flat or down.';
  if (result.reason === 'far') return "That's over 2 years away at your current pace.";
  const weeks = Math.round((dayNumber(result.date) - dayNumber(daysAgo(0))) / 7);
  const when =
    weeks <= 1
      ? 'in about a week'
      : weeks <= 8
        ? `in about ${weeks} weeks`
        : `around ${new Date(result.date + 'T12:00:00').toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
          })}`;
  return `At your current pace, ${when}.`;
}

function StrengthCard({ exercise, range }) {
  const { settings, updateSettings } = useSettings();
  const goal = settings.liftGoals[exercise.key] || 0;
  const [text, setText] = useState(goal ? String(goal) : '');
  const unit = exercise.weighted ? 'lbs' : 'reps';

  function change(value) {
    const clean = value.replace(/[^\d.]/g, '');
    setText(clean);
    const { [exercise.key]: _old, ...others } = settings.liftGoals;
    const next = parseFloat(clean);
    updateSettings({ liftGoals: next > 0 ? { ...others, [exercise.key]: next } : others });
  }

  return (
    <Card title={exercise.weighted ? 'Strength' : 'Reps'}>
      <StrengthChart exercise={exercise} range={range} goal={goal} />
      <label className="goal-row">
        <span>{exercise.weighted ? 'Goal max' : 'Goal'}</span>
        <input
          type="text"
          inputMode="decimal"
          placeholder="Not set"
          value={text}
          onChange={(e) => change(e.target.value)}
        />
        <span className="card-note">{unit}</span>
      </label>
      {goal > 0 && <p className="goal-message">{goalMessage(projectGoal(exercise, goal))}</p>}
    </Card>
  );
}

function RepBests({ exercise }) {
  const rows = repBests(exercise);
  return (
    <Card title="Best sets">
      <div className="rep-bests" data-no-swipe>
        {rows.map(({ reps, weight, date }) => (
          <div key={reps} className="rep-best">
            <span className="rep-best-weight">{short(weight)}</span>
            <span className="rep-best-reps">
              × {reps} rep{reps === 1 ? '' : 's'}
            </span>
            <span className="rep-best-date">
              {new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function VolumeCard({ exercise, range }) {
  const [selected, setSelected] = useState(null);
  const from = rangeStart(range, [exercise.sessions[0].date]);
  const sessions = exercise.sessions.filter((s) => s.date >= from);
  if (sessions.length === 0) return null;
  const picked = sessions.find((s) => s.date === selected);
  const average = sessions.reduce((sum, s) => sum + s.volume, 0) / sessions.length;
  const labeled = [0, sessions.length - 1];
  return (
    <Card title="Volume per session">
      <Readout
        value={whole(picked ? picked.volume : average)}
        unit="lbs"
        note={picked ? formatDateFull(picked.date) : `Average, ${rangeLabel(range)}`}
      />
      <BarChart
        data={sessions.map(({ date, volume }, i) => ({
          date,
          value: volume,
          label: labeled.includes(i) ? formatDate(date) : '',
        }))}
        color="var(--accent)"
        selected={picked?.date}
        onSelect={setSelected}
        description={`${exercise.name} volume per session`}
      />
    </Card>
  );
}

const FIRST_SHOWN = 8;

function Sessions({ exercise }) {
  const [showAll, setShowAll] = useState(false);
  const records = findRecords(exercise).map((r) => r.date);
  const sessions = [...exercise.sessions].reverse();
  return (
    <Card title="History">
      {(showAll ? sessions : sessions.slice(0, FIRST_SHOWN)).map(({ date, sets }) => (
        <div key={date} className="session-row">
          <span className="session-date">
            {formatDateFull(date)}
            {records.includes(date) && <span className="pr-tag">PR</span>}
          </span>
          <span className="session-sets">{describeSets(sets)}</span>
        </div>
      ))}
      {sessions.length > FIRST_SHOWN && (
        <button className="btn-secondary" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show less' : `Show all ${sessions.length}`}
        </button>
      )}
    </Card>
  );
}
