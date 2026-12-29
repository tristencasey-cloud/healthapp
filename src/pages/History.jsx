import { useEffect, useMemo, useState } from 'react';
import BarChart from '../components/BarChart';
import { getAllFoodLogs } from '../db';
import { getGoals } from '../storage';
import { formatDate, formatDateFull, localDateStr } from '../utils/helpers';
import { NUTRIENTS, averageOf, dailyTotals, dateRange } from '../utils/stats';

const RANGES = [7, 30, 90];

const amount = (n, unit) => `${Math.round(n).toLocaleString()}${unit === 'g' ? 'g' : ` ${unit}`}`;

const macroLine = (day) =>
  `${amount(day.calories, 'cal')} · P:${Math.round(day.protein)}g C:${Math.round(day.carbs)}g F:${Math.round(day.fat)}g`;

// Weekdays for a week. Longer ranges only have room for the ends and the middle.
function dayLabel(date, i, count) {
  if (count === 7) {
    return new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
  }
  if (i === count - 1) return 'Today';
  return i === 0 || i === Math.floor(count / 2) ? formatDate(date) : '';
}

export default function History({ onClose }) {
  const [totals, setTotals] = useState(null);
  const [nutrientKey, setNutrientKey] = useState('calories');
  const [range, setRange] = useState(7);
  const [selected, setSelected] = useState(null);
  const [showDays, setShowDays] = useState(false);
  const goals = useMemo(() => getGoals(), []);

  useEffect(() => {
    // Opened from a card partway down the Overview page
    window.scrollTo(0, 0);
    getAllFoodLogs().then((logs) => setTotals(dailyTotals(logs)));
  }, []);

  const nutrient = NUTRIENTS.find((n) => n.key === nutrientKey);
  const goal = goals[nutrientKey] || 0;
  const today = localDateStr();
  const dates = dateRange(range);
  const fullDays = dates.filter((d) => d !== today);
  const average = totals && averageOf(totals, fullDays, nutrientKey);
  const loggedDays = totals ? dates.filter((d) => totals[d]) : [];
  const loggedFullDays = loggedDays.filter((d) => d !== today).length;
  const selectedDay = selected && totals?.[selected];

  function changeRange(days) {
    setRange(days);
    setSelected(null);
  }

  return (
    <div className="page profile-page">
      <div className="profile-header">
        <h1 className="page-title">History</h1>
        <button className="btn-close" onClick={onClose} aria-label="Close history">
          ×
        </button>
      </div>
      <div className="tab-row history-tabs">
        {NUTRIENTS.map(({ key, label }) => (
          <button
            key={key}
            className={`tab-btn ${nutrientKey === key ? 'active' : ''}`}
            onClick={() => setNutrientKey(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="progress-sort-pills history-ranges">
        {RANGES.map((days) => (
          <button
            key={days}
            className={`sort-pill ${range === days ? 'active' : ''}`}
            onClick={() => changeRange(days)}
          >
            {days} days
          </button>
        ))}
      </div>
      {totals && loggedDays.length === 0 && (
        <div className="empty-state">
          <span>No food logged in the last {range} days</span>
          <span className="empty-state-hint">Log food on the Diet tab to see it here</span>
        </div>
      )}
      {loggedDays.length > 0 && (
        <>
          <div className="card">
            <span className="card-label">Daily average</span>
            <div className="history-average">
              {average === null ? '–' : Math.round(average).toLocaleString()}
              {average !== null && <span className="week-stat-unit"> {nutrient.unit}</span>}
            </div>
            <div className="display-sub">
              {loggedFullDays} day{loggedFullDays === 1 ? '' : 's'} logged, not counting today
            </div>
            <BarChart
              data={dates.map((date, i) => ({
                date,
                value: totals[date]?.[nutrientKey] ?? null,
                label: dayLabel(date, i, range),
              }))}
              goal={goal}
              color={nutrient.color}
              selected={selected}
              onSelect={setSelected}
              description={`${nutrient.label} per day, last ${range} days`}
            />
            {goal > 0 && (
              <div className="history-goal-key">
                <span className="history-goal-dash" /> Current goal, {amount(goal, nutrient.unit)}
              </div>
            )}
            <div className="history-detail" aria-live="polite">
              {selected ? (
                <>
                  <span className="history-detail-date">
                    {selected === today ? 'Today so far' : formatDateFull(selected)}
                  </span>
                  <span>{selectedDay ? macroLine(selectedDay) : 'Nothing logged'}</span>
                </>
              ) : (
                <span className="history-detail-hint">Tap a bar to see that day</span>
              )}
            </div>
          </div>
          <button className="btn-secondary" onClick={() => setShowDays(!showDays)}>
            {showDays ? 'Hide the list' : 'Show as a list'}
          </button>
          {showDays && (
            <div className="log-list history-list">
              {[...loggedDays].reverse().map((date) => (
                <div key={date} className="log-item">
                  <div className="log-item-content">
                    <span className="log-exercise">
                      {date === today ? 'Today so far' : formatDateFull(date)}
                    </span>
                    <span className="log-details">{macroLine(totals[date])}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
