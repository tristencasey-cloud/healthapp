import { useMemo, useState } from 'react';
import { useSettings } from '../../settings';
import { useExercises } from '../../useHistory';
import { short } from '../../utils/format';
import { daysAgo } from '../../utils/helpers';
import { MUSCLES } from '../../utils/muscles';
import { muscleRecovery, muscleSets, muscleTrends, setTarget } from '../../utils/strength';
import BodyMap from '../BodyMap';
import Card from '../Card';
import Pills from '../Pills';

const MODES = [
  { key: 'sets', label: 'Sets' },
  { key: 'recovery', label: 'Recovery' },
  { key: 'trend', label: 'Getting stronger' },
];

const shade = (percent) => `color-mix(in srgb, var(--accent) ${percent}%, var(--muscle))`;

const SET_LEVELS = [
  { color: 'var(--muscle)', label: 'None' },
  { color: shade(30), label: 'A little' },
  { color: shade(60), label: 'Close' },
  { color: 'var(--accent)', label: 'Hit target' },
];
const RECOVERY_LEVELS = [
  { color: 'var(--down)', label: 'Trained today' },
  { color: 'color-mix(in srgb, var(--down) 45%, var(--muscle))', label: 'Recovering' },
  { color: 'var(--up)', label: 'Ready' },
  { color: 'var(--muscle)', label: 'Not trained yet' },
];
const TREND_LEVELS = [
  { color: 'var(--up)', label: 'Up' },
  { color: 'var(--steady)', label: 'Steady' },
  { color: 'var(--down)', label: 'Down' },
  { color: 'var(--muscle)', label: 'Not enough yet' },
];

function setsView(history, settings) {
  const sets = muscleSets(history.workouts, settings.exerciseMuscles, daysAgo(6));
  return {
    levels: SET_LEVELS,
    note: 'Last 7 days against your weekly target. Helping muscles count as half a set.',
    rows: ({ key }) => {
      const target = setTarget(settings, key);
      const share = sets[key] / target;
      return {
        level: sets[key] === 0 ? 0 : share < 0.5 ? 1 : share < 1 ? 2 : 3,
        text: (
          <>
            {short(sets[key])}
            <span className="muscle-target"> / {target}</span>
          </>
        ),
      };
    },
  };
}

function recoveryView(history, settings) {
  const state = muscleRecovery(history.workouts, settings.exerciseMuscles);
  return {
    levels: RECOVERY_LEVELS,
    note: 'A rough guide from days and sets. How you feel beats this.',
    rows: ({ key }) => {
      const { lastTrained, daysLeft } = state[key];
      if (!lastTrained) return { level: 3, text: '–' };
      if (lastTrained === daysAgo(0)) return { level: 0, text: 'Today' };
      if (daysLeft > 0) return { level: 1, text: daysLeft === 1 ? '1 day' : `${daysLeft} days` };
      return { level: 2, text: 'Ready' };
    },
  };
}

function trendView(exercises) {
  const trends = muscleTrends(exercises);
  return {
    levels: TREND_LEVELS,
    note: 'Your best estimated max on the lifts that train it, last 4 weeks against the 4 before.',
    rows: ({ key }) => {
      const change = trends[key];
      if (change === null) return { level: 3, text: '–' };
      if (Math.abs(change) < 1) return { level: 1, text: 'Steady' };
      return change > 0
        ? { level: 0, text: `↑ ${short(change)}%` }
        : { level: 2, text: `↓ ${short(-change)}%` };
    },
  };
}

export default function BodyMapCard({ history, onOpen }) {
  const { settings } = useSettings();
  const exercises = useExercises(history);
  const [mode, setMode] = useState('sets');

  const view = useMemo(
    () =>
      ({
        sets: () => setsView(history, settings),
        recovery: () => recoveryView(history, settings),
        trend: () => trendView(exercises),
      })[mode](),
    [mode, history, settings, exercises]
  );
  const rows = MUSCLES.map((muscle) => ({ ...muscle, ...view.rows(muscle) }));
  const unmatched = exercises.filter((e) => !e.muscles);
  const openMuscle = (muscle) => onOpen({ type: 'muscle', muscle });

  return (
    <Card title="Body map">
      <Pills options={MODES} value={mode} onChange={setMode} />
      <BodyMap
        colors={Object.fromEntries(rows.map((r) => [r.key, view.levels[r.level].color]))}
        onSelect={openMuscle}
      />
      <div className="legend">
        {view.levels.map(({ color, label }) => (
          <span key={label} className="legend-item">
            <span className="swatch" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
      <div className="muscle-list">
        {rows.map(({ key, label, level, text }) => (
          <button key={key} className="muscle-row" onClick={() => openMuscle(key)}>
            <span className="swatch" style={{ background: view.levels[level].color }} />
            <span className="muscle-name">{label}</span>
            <span className="muscle-value">{text}</span>
          </button>
        ))}
      </div>
      <p className="card-footnote">{view.note}</p>
      {unmatched.length > 0 && (
        <button
          className="unmatched"
          onClick={() => onOpen({ type: 'exercise', exercise: unmatched[0].key })}
        >
          <span>
            Not sure what {unmatched[0].name} works
            {unmatched.length > 1 && `, or ${unmatched.length - 1} more`}
          </span>
          <span className="unmatched-action">Set it</span>
        </button>
      )}
    </Card>
  );
}
