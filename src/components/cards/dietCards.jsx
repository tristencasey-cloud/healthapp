import { useMemo, useState } from 'react';
import { getProfile } from '../../storage';
import { useSettings } from '../../settings';
import { NEEDED, expectedChange, realBurn, weighIns, weightTrend } from '../../utils/energy';
import { shownNutrients } from '../../utils/features';
import { plural, short, whole } from '../../utils/format';
import { currentProfile } from '../../utils/goals';
import { formatDateFull, localDateStr } from '../../utils/helpers';
import { groupByBin, makeBins, rangeLabel, rangeStart } from '../../utils/ranges';
import { averageOf, dailyTotals, macroLine, onCalorieTarget, topFoods } from '../../utils/stats';
import { calculateTDEE } from '../../utils/tdee';
import Card from '../Card';
import Pills from '../Pills';
import BarChart from '../charts/BarChart';
import LineChart from '../charts/LineChart';
import MiniBars from '../charts/MiniBars';
import Readout from '../charts/Readout';
import ShareBars from '../charts/ShareBars';
import Sparkline from '../charts/Sparkline';
import HalfCard from './HalfCard';
import YearCard from './YearCard';

const average = (values) =>
  values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

const isToday = (date) => date === localDateStr();
const dayTitle = (date) => (isToday(date) ? 'Today so far' : formatDateFull(date));

const signed = (n, digits = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`;

// Average per logged day in each bar. Today only shows when it has its own bar,
// since half a day would drag a week's average down.
function averageBins(totals, range, key) {
  const dates = Object.keys(totals).sort();
  const bins = makeBins(rangeStart(range, dates.slice(0, 1)), 'day');
  const groups = groupByBin(
    bins,
    dates.map((date) => ({ date, value: totals[date][key] }))
  );
  return bins.map((bin, i) => {
    const single = bin.from === bin.to;
    const rows = groups[i].filter((row) => single || !isToday(row.date));
    return { ...bin, date: bin.from, single, value: average(rows.map((r) => r.value)) };
  });
}

const GoalKey = ({ goal, unit }) =>
  goal > 0 && (
    <div className="history-goal-key">
      <span className="history-goal-dash" /> Current goal, {whole(goal)} {unit}
    </div>
  );

const LIST_SHOWN = 14;

export function CaloriesCard({ history, goals, range, size }) {
  const { settings } = useSettings();
  const nutrients = shownNutrients(settings);
  const [nutrientKey, setNutrientKey] = useState('calories');
  const [selected, setSelected] = useState(null);
  const [listed, setListed] = useState(0);
  const totals = useMemo(() => dailyTotals(history.foods), [history]);

  const nutrient = nutrients.find((n) => n.key === nutrientKey) || nutrients[0];
  const goal = goals[nutrient.key] || 0;
  const data = averageBins(totals, range, nutrient.key);
  const logged = Object.keys(totals)
    .filter((d) => d >= data[0].from && d <= localDateStr())
    .sort();
  const fullDays = logged.filter((d) => !isToday(d));
  const mean = averageOf(totals, fullDays, nutrient.key);

  if (size === 'half') {
    return (
      <HalfCard
        title="Calories"
        value={mean === null ? '–' : whole(mean)}
        note={`a day, ${rangeLabel(range)}`}
      >
        <MiniBars values={data.slice(-14).map((d) => d.value)} goal={goal} />
      </HalfCard>
    );
  }

  const picked = data.find((d) => d.date === selected);
  const pickedDates = picked ? logged.filter((d) => d >= picked.from && d <= picked.to) : [];

  return (
    <Card title={nutrients.length > 1 ? 'Calories and macros' : 'Calories'}>
      {nutrients.length > 1 && (
        <Pills
          options={nutrients}
          value={nutrient.key}
          onChange={(key) => {
            setNutrientKey(key);
            setSelected(null);
          }}
        />
      )}
      {logged.length === 0 ? (
        <p className="chart-empty">No food logged in the {rangeLabel(range)}.</p>
      ) : (
        <>
          <Readout
            value={
              picked
                ? picked.value === null
                  ? '–'
                  : whole(picked.value)
                : mean === null
                  ? '–'
                  : whole(mean)
            }
            unit={nutrient.unit}
            note={
              picked
                ? picked.single
                  ? dayTitle(picked.from)
                  : `Daily average, ${picked.title}`
                : `Daily average over ${plural(fullDays.length, 'logged day')}`
            }
          />
          <BarChart
            data={data}
            goal={goal}
            color={nutrient.color}
            selected={selected}
            onSelect={setSelected}
            description={`${nutrient.label}, ${rangeLabel(range)}`}
          />
          <GoalKey goal={goal} unit={nutrient.unit} />
          {picked?.single && (
            <p className="card-footnote">
              {pickedDates.length > 0 ? macroLine(totals[picked.from], settings) : 'Nothing logged'}
            </p>
          )}
          <button className="card-link" onClick={() => setListed(listed ? 0 : LIST_SHOWN)}>
            {listed ? 'Hide the days' : 'Show each day'}
          </button>
          {listed > 0 && (
            <>
              {[...logged]
                .reverse()
                .slice(0, listed)
                .map((date) => (
                  <div key={date} className="session-row">
                    <span className="session-date">{dayTitle(date)}</span>
                    <span className="session-sets">{macroLine(totals[date], settings)}</span>
                  </div>
                ))}
              {listed < logged.length && (
                <button className="card-link" onClick={() => setListed(listed + 30)}>
                  Show more
                </button>
              )}
            </>
          )}
        </>
      )}
    </Card>
  );
}

function useWeight(history, range) {
  return useMemo(() => {
    const entries = weighIns(history.bodyStats).filter((e) => e.date <= localDateStr());
    // Smooth over everything first, so the line doesn't restart at each range
    const trend = weightTrend(entries);
    const from = rangeStart(
      range,
      entries.slice(0, 1).map((e) => e.date)
    );
    const inRange = (e) => e.date >= from;
    return { from, points: entries.filter(inRange), trend: trend.filter(inRange) };
  }, [history, range]);
}

const WeightKey = () => (
  <div className="legend">
    <span className="legend-item">
      <span className="line-key" /> Trend
    </span>
    <span className="legend-item">
      <span className="dot-key" /> Each weigh-in
    </span>
  </div>
);

const NoWeight = ({ range, onOpen }) => (
  <>
    <p className="chart-empty">No weigh-ins in the {rangeLabel(range)}.</p>
    <button className="card-link" onClick={() => onOpen({ type: 'settings', section: 'body' })}>
      Log your weight ›
    </button>
  </>
);

export function BodyWeightCard({ history, range, size, onOpen }) {
  const { points, trend } = useWeight(history, range);
  const [selected, setSelected] = useState(null);
  const now = trend[trend.length - 1];
  const change = trend.length > 1 ? now.value - trend[0].value : null;

  if (size === 'half') {
    return (
      <HalfCard
        title="Weight trend"
        value={now ? now.value.toFixed(1) : '–'}
        unit={now && 'lbs'}
        note={change === null ? 'No trend yet' : `${signed(change)} in the ${rangeLabel(range)}`}
      >
        {trend.length > 1 && <Sparkline data={trend} width={140} height={48} />}
      </HalfCard>
    );
  }
  const picked = trend.find((p) => p.date === selected);
  return (
    <Card title="Body weight">
      {!now ? (
        <NoWeight range={range} onOpen={onOpen} />
      ) : (
        <>
          <Readout
            value={(picked || now).value.toFixed(1)}
            unit="lbs"
            note={
              picked
                ? `Trend, ${formatDateFull(picked.date)}. Scale said ${
                    points.find((p) => p.date === picked.date).value
                  }`
                : `Trend weight${change === null ? '' : ` · ${signed(change)} in this range`}`
            }
          />
          <LineChart
            points={points}
            trend={trend}
            selected={selected}
            onSelect={setSelected}
            description={`Body weight, ${rangeLabel(range)}`}
          />
          <WeightKey />
        </>
      )}
    </Card>
  );
}

export function WeightCaloriesCard({ history, goals, range, size, onOpen }) {
  const totals = useMemo(() => dailyTotals(history.foods), [history]);
  const { from, points, trend } = useWeight(history, range);
  const [selected, setSelected] = useState(null);

  if (size === 'half') return <BodyWeightCard history={history} range={range} size="half" />;

  const data = averageBins(totals, range, 'calories');
  const now = trend[trend.length - 1];
  // The two charts share a date, so picking on one moves the other
  const bin = selected && data.find((d) => selected >= d.from && selected <= d.to);
  const point = selected && trend.filter((p) => p.date <= (bin?.to ?? selected)).pop();
  const shown = point || now;
  const eaten = bin
    ? bin.value
    : averageOf(
        totals,
        Object.keys(totals).filter((d) => d >= data[0].from && !isToday(d)),
        'calories'
      );

  return (
    <Card title="Weight and calories">
      {!now ? (
        <NoWeight range={range} onOpen={onOpen} />
      ) : (
        <>
          <div className="readout-pair">
            <Readout
              value={shown.value.toFixed(1)}
              unit="lbs"
              note={
                selected
                  ? `Trend, ${bin && !bin.single ? bin.title : formatDateFull(selected)}`
                  : `Trend${
                      trend.length > 1 ? ` · ${signed(now.value - trend[0].value)} in range` : ''
                    }`
              }
            />
            <Readout
              value={eaten === null || eaten === undefined ? '–' : whole(eaten)}
              unit="cal"
              note={bin?.single ? 'That day' : 'Daily average'}
            />
          </div>
          <LineChart
            points={points}
            trend={trend}
            from={from}
            to={localDateStr()}
            height={150}
            selected={point?.date}
            onSelect={setSelected}
            description={`Body weight, ${rangeLabel(range)}`}
          />
          <BarChart
            data={data.map((d) => ({ ...d, label: '' }))}
            goal={goals.calories}
            color="var(--steady)"
            selected={bin?.date}
            onSelect={setSelected}
            description={`Calories, ${rangeLabel(range)}`}
          />
          <WeightKey />
          <GoalKey goal={goals.calories} unit="cal" />
        </>
      )}
    </Card>
  );
}

function Need({ label, have, need }) {
  return (
    <div className="need">
      <span>{label}</span>
      <span className="need-count">
        {Math.min(have, need)} of {need}
      </span>
      <span className="share-track">
        <span style={{ width: `${Math.min(have / need, 1) * 100}%` }} />
      </span>
    </div>
  );
}

export function BurnCard({ history, goals, size }) {
  const result = useMemo(() => realBurn(history.foods, history.bodyStats), [history]);

  if (size === 'half') {
    return (
      <HalfCard
        title="Real burn"
        value={result.burn ? whole(result.burn) : '–'}
        unit={result.burn && 'cal'}
        note={result.burn ? 'a day, last 4 weeks' : 'Needs about 3 weeks of logs'}
      />
    );
  }

  if (result.needs) {
    const { days, weighIns: count, span } = result.needs;
    return (
      <Card title="Your real burn">
        <p className="card-lead">
          This works out the calories you really burn from your own food and weight. It needs a bit
          more from the last 4 weeks:
        </p>
        <Need label="Days with food logged" have={days} need={NEEDED.days} />
        <Need label="Weigh-ins" have={count} need={NEEDED.weighIns} />
        <Need label="Days from first weigh-in to last" have={span} need={NEEDED.span} />
      </Card>
    );
  }

  const { burn, margin, intake, perWeek } = result;
  const estimate = calculateTDEE(currentProfile(getProfile(), history.bodyStats));
  const expected = expectedChange(goals.calories, burn);
  return (
    <Card title="Your real burn">
      <Readout
        value={whole(burn)}
        unit="cal a day"
        note={`Give or take ${margin}, from the last 4 weeks`}
      />
      <dl className="fact-list">
        <div>
          <dt>You ate</dt>
          <dd>{whole(intake)} a day</dd>
        </div>
        <div>
          <dt>Your weight moved</dt>
          <dd>{signed(perWeek)} lbs a week</dd>
        </div>
        {estimate && (
          <div>
            <dt>The formula in Settings says</dt>
            <dd>{whole(estimate)}</dd>
          </div>
        )}
      </dl>
      {goals.calories > 0 && (
        <p className="card-footnote">
          At your goal of {whole(goals.calories)} a day, expect to{' '}
          {Math.abs(expected) < 0.15
            ? 'stay about where you are.'
            : `${expected < 0 ? 'lose' : 'gain'} about ${short(Math.abs(expected))} lbs a week.`}
        </p>
      )}
    </Card>
  );
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_WEEKDAYS = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
];

export function GoalDaysCard({ history, goals, range, size }) {
  const { settings } = useSettings();
  const [selected, setSelected] = useState(null);
  const totals = useMemo(() => dailyTotals(history.foods), [history]);
  const all = Object.keys(totals).sort();
  const from = rangeStart(range, all.slice(0, 1));
  const dates = all.filter((d) => d >= from && d < localDateStr());
  const onTarget = dates.filter((d) => onCalorieTarget(totals[d], goals)).length;
  const percent = (n) => (dates.length ? `${Math.round((n / dates.length) * 100)}%` : '–');

  if (size === 'half') {
    return (
      <HalfCard
        title="Goal days"
        value={percent(onTarget)}
        note={dates.length ? `on calories, ${onTarget} of ${dates.length} days` : 'No days yet'}
      />
    );
  }

  const byWeekday = WEEKDAYS.map((label, i) => ({
    date: label,
    label,
    value: averageOf(
      totals,
      dates.filter((d) => new Date(d + 'T12:00:00').getDay() === i),
      'calories'
    ),
  }));
  // The weekday that strays furthest, once there's enough to call it a pattern
  const gaps = byWeekday.map((d) => (d.value === null ? 0 : d.value - goals.calories));
  const worst = gaps.reduce((a, gap, i) => (Math.abs(gap) > Math.abs(gaps[a]) ? i : a), 0);
  const hasPattern = dates.length >= 14 && Math.abs(gaps[worst]) > goals.calories * 0.1;
  const picked = byWeekday.findIndex((d) => d.date === selected);
  const showProtein = !settings.hiddenNutrients.includes('protein') && goals.protein > 0;
  const proteinDays = dates.filter((d) => totals[d].protein >= goals.protein).length;

  return (
    <Card title="Goal days">
      {dates.length === 0 || !goals.calories ? (
        <p className="chart-empty">
          {goals.calories
            ? `No full days logged in the ${rangeLabel(range)}.`
            : 'Set a calorie goal in Settings first.'}
        </p>
      ) : (
        <>
          <div className="readout-pair">
            <Readout
              value={percent(onTarget)}
              note={`Within 10% on calories, ${onTarget} of ${dates.length} days`}
            />
            {showProtein && (
              <Readout
                value={percent(proteinDays)}
                note={`Hit protein, ${proteinDays} of ${dates.length} days`}
              />
            )}
          </div>
          <BarChart
            data={byWeekday}
            goal={goals.calories}
            color="var(--accent)"
            selected={selected}
            onSelect={setSelected}
            description="Average calories by weekday"
          />
          <GoalKey goal={goals.calories} unit="cal" />
          <p className="card-footnote">
            {picked >= 0
              ? `${FULL_WEEKDAYS[picked]} average ${
                  byWeekday[picked].value === null
                    ? 'nothing yet'
                    : `${whole(byWeekday[picked].value)} cal`
                }.`
              : hasPattern
                ? `${FULL_WEEKDAYS[worst]} are the outlier, about ${whole(Math.abs(gaps[worst]))} cal ${
                    gaps[worst] > 0 ? 'over' : 'under'
                  } your goal.`
                : 'Average calories by weekday.'}
          </p>
        </>
      )}
    </Card>
  );
}

const CLOSENESS = [
  { color: 'color-mix(in srgb, var(--accent) 28%, var(--muscle))', label: 'Logged' },
  { color: 'color-mix(in srgb, var(--accent) 62%, var(--muscle))', label: 'Within 20%' },
  { color: 'var(--accent)', label: 'Within 10%' },
];

export function EatingYearCard({ history, goals }) {
  const { settings } = useSettings();
  const totals = useMemo(() => dailyTotals(history.foods), [history]);
  const dates = Object.keys(totals);
  return (
    <YearCard
      title="Eating year"
      dates={dates}
      levels={goals.calories ? CLOSENESS : CLOSENESS.slice(0, 1)}
      levelOf={(date) => {
        if (!totals[date]) return null;
        if (!goals.calories) return 0;
        const off = Math.abs(totals[date].calories - goals.calories) / goals.calories;
        return off <= 0.1 ? 2 : off <= 0.2 ? 1 : 0;
      }}
      describe={(date) => (totals[date] ? macroLine(totals[date], settings) : 'Nothing logged')}
      summary={(year) => {
        const inYear = dates.filter((d) => d.startsWith(year));
        const close = inYear.filter((d) => onCalorieTarget(totals[d], goals)).length;
        return `Logged ${plural(inYear.length, 'day')} in ${year}${
          goals.calories ? `, ${close} within 10% of your goal` : ''
        }`;
      }}
    />
  );
}

export function TopFoodsCard({ history, range, size }) {
  const { settings } = useSettings();
  const nutrients = shownNutrients(settings);
  const [nutrientKey, setNutrientKey] = useState('calories');
  const nutrient = nutrients.find((n) => n.key === nutrientKey) || nutrients[0];
  const from = rangeStart(range, history.foods.map((f) => f.date).slice(0, 1));
  const start = range === 'all' ? '' : from;
  const foods = useMemo(
    () =>
      topFoods(
        history.foods.filter((f) => f.date >= start),
        nutrient.key
      ),
    [history, start, nutrient.key]
  );
  const rows = foods.slice(0, size === 'half' ? 4 : 7).map(({ name, total, share, times }) => ({
    label: name,
    value: total,
    text:
      size === 'half' ? `${Math.round(share * 100)}%` : `${Math.round(share * 100)}% · ${times}×`,
  }));

  if (size === 'half') {
    return (
      <Card title="Top foods" className="half-card">
        {rows.length ? <ShareBars rows={rows} /> : <p className="readout-note">No food yet</p>}
      </Card>
    );
  }
  return (
    <Card title="Top foods">
      {nutrients.length > 1 && (
        <Pills options={nutrients} value={nutrient.key} onChange={setNutrientKey} />
      )}
      {rows.length === 0 ? (
        <p className="chart-empty">Nothing here for the {rangeLabel(range)}.</p>
      ) : (
        <>
          <ShareBars rows={rows} color={nutrient.color} />
          <p className="card-footnote">
            Share of all your {nutrient.label.toLowerCase()}, and how many times you logged it.
          </p>
        </>
      )}
    </Card>
  );
}

export function WaterHistoryCard({ history, goals, range, size }) {
  const [selected, setSelected] = useState(null);
  const totals = useMemo(
    () => Object.fromEntries(history.water.filter((w) => w.oz > 0).map((w) => [w.date, w])),
    [history]
  );
  const data = averageBins(totals, range, 'oz');
  const full = Object.keys(totals).filter((d) => d >= data[0].from && d < localDateStr());
  const mean = averageOf(totals, full, 'oz');
  const met = full.filter((d) => totals[d].oz >= goals.waterGoal).length;

  if (size === 'half') {
    return (
      <HalfCard
        title="Water"
        value={mean === null ? '–' : whole(mean)}
        unit={mean !== null && 'oz'}
        note={mean === null ? 'None logged yet' : 'a day'}
      >
        <MiniBars
          values={data.slice(-14).map((d) => d.value)}
          goal={goals.waterGoal}
          color="var(--water)"
        />
      </HalfCard>
    );
  }
  const picked = data.find((d) => d.date === selected);
  const value = picked ? picked.value : mean;
  return (
    <Card title="Water">
      <Readout
        value={value === null ? '–' : whole(value)}
        unit="oz"
        note={
          picked
            ? picked.single
              ? dayTitle(picked.from)
              : `Daily average, ${picked.title}`
            : `Daily average. Goal hit on ${met} of ${plural(full.length, 'day')}`
        }
      />
      <BarChart
        data={data}
        goal={goals.waterGoal}
        color="var(--water)"
        selected={selected}
        onSelect={setSelected}
        description={`Water, ${rangeLabel(range)}`}
      />
      <GoalKey goal={goals.waterGoal} unit="oz" />
    </Card>
  );
}
