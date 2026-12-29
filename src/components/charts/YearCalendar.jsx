import { useMemo } from 'react';
import { localDateStr } from '../../utils/helpers';

const CELL = 12;
const STEP = 14;

function monthDays(year, month) {
  const offset = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => ({
    date: localDateStr(new Date(year, month, i + 1)),
    x: ((offset + i) % 7) * STEP,
    y: Math.floor((offset + i) / 7) * STEP,
  }));
}

// A year as 12 small months. colorOf(date) gives a color, or null for a blank day.
// Tap a day or drag across to pick one.
export default function YearCalendar({ year, colorOf, selected, onSelect, description }) {
  const months = useMemo(
    () => Array.from({ length: 12 }, (_, month) => monthDays(year, month)),
    [year]
  );
  const today = localDateStr();

  function pick(e) {
    const date = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.date;
    if (date && date <= today) onSelect(date);
  }

  return (
    <div
      className="year-calendar"
      role="img"
      aria-label={description}
      data-no-swipe
      onPointerDown={(e) => {
        // Touch pointers stick to the first element unless they're let go
        if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => e.buttons > 0 && pick(e)}
    >
      {months.map((days, month) => (
        <div key={month}>
          <span className="year-month">
            {new Date(year, month, 1).toLocaleDateString('en-US', { month: 'short' })}
          </span>
          <svg viewBox={`-1 -1 ${STEP * 7} ${STEP * 6}`}>
            {days.map(({ date, x, y }) => (
              <rect
                key={date}
                data-date={date}
                className={`year-day${date > today ? ' future' : ''}${
                  date === selected ? ' selected' : ''
                }`}
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                rx="2.5"
                style={{ fill: colorOf(date) || undefined }}
              />
            ))}
          </svg>
        </div>
      ))}
    </div>
  );
}
