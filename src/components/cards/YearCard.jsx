import { useState } from 'react';
import { formatDateFull } from '../../utils/helpers';
import Card from '../Card';
import YearCalendar from '../charts/YearCalendar';

// levels: [{ color, label }]. levelOf(date) is an index into it, or null.
// describe(date) is the text for a picked day.
export default function YearCard({ title, dates, levels, levelOf, describe, summary }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [selected, setSelected] = useState(null);
  const firstYear = dates.reduce((min, d) => Math.min(min, Number(d.slice(0, 4))), thisYear);

  function move(step) {
    setYear(year + step);
    setSelected(null);
  }

  return (
    <Card
      title={title}
      action={
        <span className="stepper">
          <button onClick={() => move(-1)} disabled={year <= firstYear} aria-label="Year before">
            ‹
          </button>
          <span>{year}</span>
          <button onClick={() => move(1)} disabled={year >= thisYear} aria-label="Next year">
            ›
          </button>
        </span>
      }
    >
      <YearCalendar
        year={year}
        colorOf={(date) => levels[levelOf(date)]?.color}
        selected={selected}
        onSelect={setSelected}
        description={`${title}, ${year}. ${summary(year)}`}
      />
      <div className="legend">
        {levels.map(({ color, label }) => (
          <span key={label} className="legend-item">
            <span className="swatch" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
      <div className="year-detail" aria-live="polite">
        {selected ? (
          <>
            <strong>{formatDateFull(selected)}</strong>
            <span>{describe(selected)}</span>
          </>
        ) : (
          <span className="readout-note">{summary(year)}</span>
        )}
      </div>
    </Card>
  );
}
