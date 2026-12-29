import { useState } from 'react';
import { formatDateFull } from '../utils/helpers';
import { short } from '../utils/format';
import { rangeLabel, rangeStart } from '../utils/ranges';
import { MAX_REPS_FOR_ESTIMATE, findRecords, strengthPoints } from '../utils/strength';
import LineChart from './charts/LineChart';
import Readout from './charts/Readout';

// Estimated max over time for one exercise, or best reps if it has no weight
export default function StrengthChart({ exercise, range, goal }) {
  const [selected, setSelected] = useState(null);
  const all = strengthPoints(exercise);
  const from = rangeStart(range, [all[0]?.date].filter(Boolean));
  const points = all.filter((p) => p.date >= from);

  if (all.length === 0) {
    return (
      <p className="chart-empty">
        Sets over {MAX_REPS_FOR_ESTIMATE} reps can&apos;t give a fair max. Log a heavier set to see
        one here.
      </p>
    );
  }
  if (points.length === 0) {
    return <p className="chart-empty">Not logged in the {rangeLabel(range)}.</p>;
  }

  const records = findRecords(exercise).map((r) => r.date);
  const picked = points.find((p) => p.date === selected);
  const shown = picked || points[points.length - 1];
  const change = shown.value - points[0].value;
  const unit = exercise.weighted ? 'lbs' : 'reps';

  return (
    <>
      <Readout
        value={exercise.weighted ? Math.round(shown.value) : shown.value}
        unit={unit}
        note={
          picked
            ? `${formatDateFull(picked.date)}${records.includes(picked.date) ? ' · PR' : ''}`
            : `${exercise.weighted ? 'Estimated one-rep max' : 'Most reps in a set'}${
                points.length > 1
                  ? ` · ${change >= 0 ? '+' : '−'}${short(Math.abs(change))} in this range`
                  : ''
              }`
        }
      />
      <LineChart
        points={points}
        marks={records}
        goal={goal}
        selected={picked?.date}
        onSelect={setSelected}
        description={`${exercise.name}, ${rangeLabel(range)}`}
      />
      <div className="legend">
        {points.some((p) => records.includes(p.date)) && (
          <span className="legend-item">
            <span className="ring" /> PR
          </span>
        )}
        {goal > 0 && (
          <span className="legend-item">
            <span className="history-goal-dash" /> Goal, {short(goal)} {unit}
          </span>
        )}
      </div>
    </>
  );
}
