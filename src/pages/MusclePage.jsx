import { useState } from 'react';
import BodyMap from '../components/BodyMap';
import Card from '../components/Card';
import PageHeader from '../components/PageHeader';
import Pills from '../components/Pills';
import StrengthChart from '../components/StrengthChart';
import BarChart from '../components/charts/BarChart';
import Readout from '../components/charts/Readout';
import { useSettings } from '../settings';
import { useExercises, useHistory } from '../useHistory';
import { plural, relativeDay, short } from '../utils/format';
import { daysAgo } from '../utils/helpers';
import { muscleLabel } from '../utils/muscles';
import { RANGES, makeBins, rangeStart } from '../utils/ranges';
import { lastDate, muscleRecovery, muscleSets, recentChange, setTarget } from '../utils/strength';

export default function MusclePage({ muscle, onOpen, onClose }) {
  const history = useHistory();
  return (
    <div className="page">
      <PageHeader title={muscleLabel(muscle)} onClose={onClose} />
      {history && <MuscleDetails muscle={muscle} history={history} onOpen={onOpen} />}
    </div>
  );
}

function MuscleDetails({ muscle, history, onOpen }) {
  const { settings } = useSettings();
  const exercises = useExercises(history);
  const [range, setRange] = useState('3m');
  const [lift, setLift] = useState(null);

  const fixes = settings.exerciseMuscles;
  const thisWeek = muscleSets(history.workouts, fixes, daysAgo(6))[muscle];
  const { lastTrained, daysLeft } = muscleRecovery(history.workouts, fixes)[muscle];

  const main = exercises.filter((e) => e.muscles?.main.includes(muscle));
  const helping = exercises.filter((e) => e.muscles?.helpers.includes(muscle));
  const topLifts = [...main].sort((a, b) => b.sessions.length - a.sessions.length).slice(0, 4);
  const shownLift = topLifts.find((e) => e.key === lift) || topLifts[0];

  return (
    <>
      <div className="muscle-hero">
        <BodyMap colors={{ [muscle]: 'var(--accent)' }} />
        <dl className="muscle-facts">
          <div>
            <dt>Last 7 days</dt>
            <dd>{plural(thisWeek, 'set')}</dd>
          </div>
          <div>
            <dt>Last trained</dt>
            <dd>{lastTrained ? relativeDay(lastTrained) : 'not yet'}</dd>
          </div>
          <div>
            <dt>Recovery</dt>
            <dd>{daysLeft > 0 ? `about ${plural(daysLeft, 'day')} left` : 'ready'}</dd>
          </div>
        </dl>
      </div>
      <Pills options={RANGES} value={range} onChange={setRange} className="range-pills" />
      <SetsCard muscle={muscle} history={history} range={range} />
      {shownLift && (
        <Card title="Strength">
          {topLifts.length > 1 && (
            <Pills
              options={topLifts.map((e) => ({ key: e.key, label: e.name }))}
              value={shownLift.key}
              onChange={setLift}
              className="scroll-pills"
            />
          )}
          <StrengthChart key={shownLift.key} exercise={shownLift} range={range} />
        </Card>
      )}
      <ExerciseLinks title="Trains it" exercises={main} onOpen={onOpen} />
      <ExerciseLinks title="Helps out, counts as half" exercises={helping} onOpen={onOpen} />
      {main.length + helping.length === 0 && (
        <p className="chart-empty">Nothing you&apos;ve logged hits this one yet.</p>
      )}
    </>
  );
}

function SetsCard({ muscle, history, range }) {
  const { settings, updateSettings } = useSettings();
  const [selected, setSelected] = useState(null);
  const target = setTarget(settings, muscle);
  const bins = makeBins(rangeStart(range, [history.workouts[0]?.date].filter(Boolean)), 'week');
  const data = bins.map((bin) => {
    const sets = muscleSets(history.workouts, settings.exerciseMuscles, bin.from, bin.to)[muscle];
    return { date: bin.from, label: bin.label, value: sets / bin.weeks };
  });
  const i = data.findIndex((d) => d.date === selected);
  const average = data.reduce((sum, d) => sum + d.value, 0) / data.length;
  const setTo = (next) =>
    updateSettings({ setTargets: { ...settings.setTargets, [muscle]: Math.max(1, next) } });

  return (
    <Card
      title="Sets per week"
      action={
        <span className="stepper">
          <button onClick={() => setTo(target - 1)} aria-label="Lower the target">
            −
          </button>
          <span>Target {target}</span>
          <button onClick={() => setTo(target + 1)} aria-label="Raise the target">
            +
          </button>
        </span>
      }
    >
      <Readout
        value={short(i === -1 ? average : data[i].value)}
        unit="sets"
        note={i === -1 ? 'Average week' : bins[i].title}
      />
      <BarChart
        data={data}
        goal={target}
        color="var(--accent)"
        selected={selected}
        onSelect={setSelected}
        description={`${muscleLabel(muscle)} sets per week`}
      />
    </Card>
  );
}

function ExerciseLinks({ title, exercises, onOpen }) {
  if (exercises.length === 0) return null;
  return (
    <Card title={title}>
      <div className="link-list">
        {exercises.map((exercise) => {
          const change = recentChange(exercise);
          return (
            <button
              key={exercise.key}
              className="link-row"
              onClick={() => onOpen({ type: 'exercise', exercise: exercise.key })}
            >
              <span className="link-main">
                <span className="link-title">{exercise.name}</span>
                <span className="link-note">
                  {plural(exercise.sessions.length, 'session')} · {relativeDay(lastDate(exercise))}
                </span>
              </span>
              {change !== null && Math.abs(change) >= 1 && (
                <span className="link-value">
                  {change > 0 ? '↑' : '↓'} {short(Math.abs(change))}%
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
