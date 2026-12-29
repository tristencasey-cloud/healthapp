import { useMemo, useState } from 'react';
import { useExercises } from '../../useHistory';
import { compact, plural, relativeDay, short, whole } from '../../utils/format';
import { formatDuration } from '../../utils/helpers';
import { GROUPS, MUSCLES, muscleGroup } from '../../utils/muscles';
import { groupByBin, makeBins, rangeLabel, rangeStart } from '../../utils/ranges';
import { isWorkout } from '../../utils/stats';
import { findRecords, lastDate, recentChange, strengthPoints } from '../../utils/strength';
import { countSets, getLiftVolume } from '../../utils/workouts';
import Card from '../Card';
import Pills from '../Pills';
import StrengthChart from '../StrengthChart';
import BarChart from '../charts/BarChart';
import MiniBars from '../charts/MiniBars';
import Readout from '../charts/Readout';
import ShareBars from '../charts/ShareBars';
import Sparkline from '../charts/Sparkline';
import HalfCard from './HalfCard';
import YearCard from './YearCard';

const sum = (rows, pick) => rows.reduce((total, row) => total + (pick(row) || 0), 0);
const allLifts = (logs) => logs.flatMap((log) => log.lifts || []);
const allCardio = (logs) => logs.flatMap((log) => log.cardio || []);

const latest = (exercise) => strengthPoints(exercise).at(-1)?.value ?? null;
const unitOf = (exercise) => (exercise.weighted ? 'lbs' : 'reps');
const openExercise = (onOpen, { key }) => onOpen({ type: 'exercise', exercise: key });

// One value per week over a range. Months turn into a weekly average, so bars
// mean the same thing on every range.
function weeklyData(logs, range, pick) {
  const bins = makeBins(rangeStart(range, [logs[0]?.date].filter(Boolean)), 'week');
  const groups = groupByBin(bins, logs);
  return bins.map((bin, i) => ({
    date: bin.from,
    label: bin.label,
    title: bin.title,
    value: pick(groups[i]) / bin.weeks,
  }));
}

// A weekly bar chart with its number on top
function WeeklyChart({ data, format, unit, description }) {
  const [selected, setSelected] = useState(null);
  const picked = data.find((d) => d.date === selected);
  const average = sum(data, (d) => d.value) / data.length;
  return (
    <>
      <Readout
        value={format(picked ? picked.value : average)}
        unit={unit}
        note={picked ? picked.title : 'Average week'}
      />
      <BarChart
        data={data}
        color="var(--accent)"
        selected={picked?.date}
        onSelect={setSelected}
        description={description}
      />
    </>
  );
}

// These lead the list, since they're what people mean by "how strong am I"
const isBigLift = ({ key }) => /^(barbell |back )?(bench( press)?|squats?|deadlifts?)$/.test(key);

export function StrengthCard({ history, range, size, onOpen }) {
  const exercises = useExercises(history);
  const [chosen, setChosen] = useState(null);
  const from = rangeStart(range, [history.workouts[0]?.date].filter(Boolean));

  const main = useMemo(
    () =>
      exercises
        .filter((e) => e.weighted && latest(e) !== null)
        .map((e) => ({ ...e, recent: e.sessions.filter((s) => s.date >= from).length }))
        .filter((e) => e.recent > 0)
        .sort((a, b) => isBigLift(b) - isBigLift(a) || b.recent - a.recent)
        .slice(0, 6),
    [exercises, from]
  );
  const shown = main.find((e) => e.key === chosen) || main[0];

  if (!shown) {
    return size === 'half' ? (
      <HalfCard title="Strength" value="–" note="Log some lifts" />
    ) : (
      <Card title="Strength">
        <p className="chart-empty">
          Log a lift with weight and your estimated one-rep max shows up here.
        </p>
      </Card>
    );
  }

  if (size === 'half') {
    const points = strengthPoints(shown).filter((p) => p.date >= from);
    return (
      <HalfCard title="Strength" value={whole(latest(shown))} unit="lbs" note={shown.name}>
        <Sparkline data={points} width={140} height={48} />
      </HalfCard>
    );
  }

  return (
    <Card title="Strength">
      <Pills
        options={main.map((e) => ({ key: e.key, label: e.name }))}
        value={shown.key}
        onChange={setChosen}
      />
      <StrengthChart key={shown.key} exercise={shown} range={range} />
      <button className="card-link" onClick={() => openExercise(onOpen, shown)}>
        {shown.name} details ›
      </button>
    </Card>
  );
}

const VOLUME_VIEWS = [
  { key: 'weight', label: 'Weight', unit: 'lbs', format: whole, pick: getLiftVolume },
  { key: 'sets', label: 'Sets', unit: 'sets', format: short, pick: countSets },
];

export function VolumeCard({ history, range, size }) {
  const [viewKey, setViewKey] = useState('weight');
  const view = VOLUME_VIEWS.find((v) => v.key === viewKey);
  const data = weeklyData(history.workouts, range, (logs) => sum(allLifts(logs), view.pick));

  if (size === 'half') {
    return (
      <HalfCard
        title="Volume"
        value={compact(data[data.length - 1].value)}
        unit="lbs"
        note={range === 'all' ? 'a week lately' : 'last 7 days'}
      >
        <MiniBars values={data.slice(-12).map((d) => d.value)} />
      </HalfCard>
    );
  }
  return (
    <Card title="Weekly volume">
      <Pills options={VOLUME_VIEWS} value={viewKey} onChange={setViewKey} />
      <WeeklyChart
        data={data}
        format={view.format}
        unit={view.unit}
        description={`${view.label} per week, ${rangeLabel(range)}`}
      />
    </Card>
  );
}

export function BalanceCard({ history, range, size }) {
  const exercises = useExercises(history);
  const from = rangeStart(range, [history.workouts[0]?.date].filter(Boolean));
  const totals = Object.fromEntries(GROUPS.map((g) => [g.key, 0]));
  exercises.forEach(({ muscles, sessions }) => {
    if (!muscles?.main.length) return;
    totals[muscleGroup(muscles.main[0])] += sum(
      sessions.filter((s) => s.date >= from),
      (s) => s.sets.length
    );
  });
  const all = sum(GROUPS, (g) => totals[g.key]);
  const rows = GROUPS.map(({ key, label }) => ({
    label,
    value: totals[key],
    text: all ? `${Math.round((totals[key] / all) * 100)}%` : '–',
  }));

  if (size === 'half') {
    return (
      <Card title="Balance" className="half-card">
        <ShareBars rows={rows} />
      </Card>
    );
  }
  return (
    <Card title="Balance" action={<span className="card-note">{plural(all, 'set')}</span>}>
      <ShareBars
        rows={rows.map((r) => ({ ...r, text: all ? `${r.value} sets · ${r.text}` : '–' }))}
      />
      {all >= 20 && <p className="card-footnote">{balanceNote(totals, all)}</p>}
    </Card>
  );
}

function balanceNote({ push, pull, legs }, all) {
  if (push > pull * 1.5) {
    return pull === 0
      ? 'No pulling at all here. Rows and pulldowns even out all that pressing.'
      : `You push ${short(push / pull)}× as much as you pull. A few more rows would even it out.`;
  }
  if (pull > push * 1.5 && push > 0) return `You pull ${short(pull / push)}× as much as you push.`;
  if (legs < all * 0.15) return 'Legs are getting less than a sixth of your sets.';
  return 'Push and pull are close to even.';
}

const TRAINING_LEVELS = [
  { color: 'color-mix(in srgb, var(--accent) 28%, var(--muscle))', label: 'Light or cardio' },
  { color: 'color-mix(in srgb, var(--accent) 62%, var(--muscle))', label: '8+ sets' },
  { color: 'var(--accent)', label: '16+ sets' },
];

export function TrainingYearCard({ history }) {
  const days = useMemo(
    () =>
      Object.fromEntries(
        history.workouts.map((log) => [log.date, { ...log, sets: sum(log.lifts || [], countSets) }])
      ),
    [history]
  );
  const trained = history.workouts.filter(isWorkout);

  return (
    <YearCard
      title="Training year"
      dates={trained.map((log) => log.date)}
      levels={TRAINING_LEVELS}
      levelOf={(date) => {
        const log = days[date];
        if (!log || !isWorkout(log)) return null;
        return log.sets >= 16 ? 2 : log.sets >= 8 ? 1 : 0;
      }}
      describe={(date) => {
        const log = days[date];
        if (!log || !isWorkout(log))
          return log?.splitDay === 'Rest' ? 'Rest day' : 'Nothing logged';
        return [
          log.splitDay,
          log.sets > 0 && plural(log.sets, 'set'),
          ...(log.cardio || []).map((c) => `${c.type} ${c.duration} min`),
          log.durationMinutes && formatDuration(log.durationMinutes),
        ]
          .filter(Boolean)
          .join(' · ');
      }}
      summary={(year) =>
        `Trained ${plural(trained.filter((log) => log.date.startsWith(year)).length, 'day')} in ${year}`
      }
    />
  );
}

const RECORDS_SHOWN = 5;

export function RecordsCard({ history, range, size, onOpen }) {
  const exercises = useExercises(history);
  const [showAll, setShowAll] = useState(false);
  const from = rangeStart(range, [history.workouts[0]?.date].filter(Boolean));
  const records = useMemo(
    () =>
      exercises
        .flatMap((exercise) => findRecords(exercise).map((record) => ({ exercise, ...record })))
        .filter((record) => record.date >= from)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [exercises, from]
  );

  if (size === 'half') {
    return (
      <HalfCard
        title="PRs"
        value={records.length}
        note={records[0] ? `Latest: ${records[0].exercise.name}` : rangeLabel(range)}
      >
        {records[0] && (
          <span className="card-note">
            {whole(records[0].value)} {unitOf(records[0].exercise)}, {relativeDay(records[0].date)}
          </span>
        )}
      </HalfCard>
    );
  }
  return (
    <Card title="PRs" action={<span className="card-note">{records.length} total</span>}>
      {records.length === 0 && (
        <p className="chart-empty">
          No PRs in the {rangeLabel(range)}. The next one shows up here.
        </p>
      )}
      {(showAll ? records : records.slice(0, RECORDS_SHOWN)).map(
        ({ exercise, date, value, gain }) => (
          <button
            key={exercise.key + date}
            className="link-row"
            onClick={() => openExercise(onOpen, exercise)}
          >
            <span className="link-main">
              <span className="link-title">{exercise.name}</span>
              <span className="link-note">
                {exercise.weighted ? 'Estimated max' : 'Most reps'} · {relativeDay(date)}
              </span>
            </span>
            <span className="link-value">
              {whole(value)} {unitOf(exercise)}
              <span className="link-gain">+{short(gain)}</span>
            </span>
          </button>
        )
      )}
      {records.length > RECORDS_SHOWN && (
        <button className="card-link" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show less' : `Show all ${records.length}`}
        </button>
      )}
    </Card>
  );
}

const CARDIO_VIEWS = [
  { key: 'duration', label: 'Minutes', unit: 'min', format: whole },
  { key: 'distance', label: 'Distance', unit: 'mi', format: short },
];

export function CardioCard({ history, range, size }) {
  const [viewKey, setViewKey] = useState('duration');
  const view = CARDIO_VIEWS.find((v) => v.key === viewKey);
  const data = weeklyData(history.workouts, range, (logs) =>
    sum(allCardio(logs), (c) => Number(c[viewKey]))
  );
  const from = rangeStart(range, [history.workouts[0]?.date].filter(Boolean));
  const sessions = allCardio(history.workouts.filter((log) => log.date >= from));

  if (size === 'half') {
    return (
      <HalfCard
        title="Cardio"
        value={whole(sum(data, (d) => d.value) / data.length)}
        unit="min"
        note="average week"
      >
        <MiniBars values={data.slice(-12).map((d) => d.value)} />
      </HalfCard>
    );
  }
  return (
    <Card
      title="Cardio"
      action={<span className="card-note">{plural(sessions.length, 'session')}</span>}
    >
      {sessions.length === 0 ? (
        <p className="chart-empty">No cardio in the {rangeLabel(range)}.</p>
      ) : (
        <>
          <Pills options={CARDIO_VIEWS} value={viewKey} onChange={setViewKey} />
          <WeeklyChart
            data={data}
            format={view.format}
            unit={view.unit}
            description={`Cardio ${view.label.toLowerCase()} per week, ${rangeLabel(range)}`}
          />
        </>
      )}
    </Card>
  );
}

const SORTS = [
  { key: 'recent', label: 'Recent' },
  { key: 'name', label: 'A–Z' },
  { key: 'gains', label: 'Gaining' },
  { key: 'muscle', label: 'By muscle' },
];
const LIST_SHOWN = 8;

const SORTERS = {
  recent: () => 0, // already newest first
  name: (a, b) => a.name.localeCompare(b.name),
  gains: (a, b) => (recentChange(b) ?? -Infinity) - (recentChange(a) ?? -Infinity),
};

export function ExercisesCard({ history, onOpen }) {
  const exercises = useExercises(history);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recent');
  const [showAll, setShowAll] = useState(false);

  const found = exercises.filter((e) => e.key.includes(query.trim().toLowerCase()));
  const byMuscle = sort === 'muscle';
  const groups = byMuscle
    ? [...MUSCLES, { key: undefined, label: 'Not sorted' }]
        .map(({ key, label }) => ({ label, list: found.filter((e) => e.muscles?.main[0] === key) }))
        .filter(({ list }) => list.length > 0)
    : [{ label: null, list: [...found].sort(SORTERS[sort]) }];
  const cut = !showAll && !byMuscle && !query;

  return (
    <Card
      title="All exercises"
      action={<span className="card-note">{exercises.length || ''}</span>}
    >
      {exercises.length === 0 ? (
        <p className="chart-empty">Everything you log on the Fitness tab gets a page here.</p>
      ) : (
        <>
          <input
            type="text"
            className="exercise-search"
            placeholder="Find an exercise"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Pills options={SORTS} value={sort} onChange={setSort} />
          {found.length === 0 && <p className="chart-empty">Nothing matches that.</p>}
          {groups.map(({ label, list }) => (
            <div key={label ?? 'all'}>
              {label && <h3 className="list-heading">{label}</h3>}
              {(cut ? list.slice(0, LIST_SHOWN) : list).map((exercise) => (
                <ExerciseRow
                  key={exercise.key}
                  exercise={exercise}
                  onClick={() => openExercise(onOpen, exercise)}
                />
              ))}
            </div>
          ))}
          {!byMuscle && !query && found.length > LIST_SHOWN && (
            <button className="card-link" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show less' : `Show all ${found.length}`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

function ExerciseRow({ exercise, onClick }) {
  const value = latest(exercise);
  const change = recentChange(exercise);
  return (
    <button className="link-row" onClick={onClick}>
      <span className="link-main">
        <span className="link-title">{exercise.name}</span>
        <span className="link-note">
          {plural(exercise.sessions.length, 'session')} · {relativeDay(lastDate(exercise))}
        </span>
      </span>
      <span className="link-value">
        {value !== null && `${whole(value)} ${unitOf(exercise)}`}
        {change !== null && Math.abs(change) >= 1 && (
          <span className="link-gain">
            {change > 0 ? '↑' : '↓'} {short(Math.abs(change))}%
          </span>
        )}
      </span>
    </button>
  );
}
