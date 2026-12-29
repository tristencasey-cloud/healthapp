import { useRef } from 'react';
import { compact } from '../../utils/format';
import { axisTicks } from './axis';

// Tap or drag across to pick a bar. data: [{ date, value, label }], where date is
// the first day the bar covers and value is null when nothing was logged.
export default function BarChart({ data, goal = 0, color, selected, onSelect, description }) {
  const plotRef = useRef(null);
  const ticks = axisTicks(Math.max(goal, ...data.map((d) => d.value || 0)));
  const top = ticks[ticks.length - 1];
  const pct = (value) => `${(value / top) * 100}%`;

  // Goes by position, not by bar, since a 90 day bar is too thin to tap
  function pick(e) {
    const box = plotRef.current.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * data.length);
    onSelect(data[Math.max(0, Math.min(data.length - 1, i))].date);
  }

  function handleKey(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = data.findIndex((d) => d.date === selected);
    const next = at === -1 ? data.length - 1 : at + step;
    if (data[next]) onSelect(data[next].date);
  }

  return (
    <div className="bar-chart">
      <div className="bar-chart-axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ bottom: pct(t) }}>
            {compact(t)}
          </span>
        ))}
      </div>
      <div
        ref={plotRef}
        data-no-swipe
        className={`bar-chart-plot${data.length > 40 ? ' dense' : ''}`}
        role="group"
        aria-label={description}
        tabIndex={0}
        onKeyDown={handleKey}
        onPointerDown={pick}
        onPointerMove={(e) => e.buttons > 0 && pick(e)}
      >
        {ticks.map((t) => (
          <span key={t} className="bar-chart-grid" style={{ bottom: pct(t) }} />
        ))}
        {data.map((d) => (
          <span
            key={d.date}
            className={`bar-chart-slot${selected && selected !== d.date ? ' faded' : ''}`}
          >
            {d.value > 0 && (
              <span className="bar-chart-bar" style={{ height: pct(d.value), background: color }} />
            )}
          </span>
        ))}
        {goal > 0 && <span className="bar-chart-goal" style={{ bottom: pct(goal) }} />}
      </div>
      <div className="bar-chart-labels" aria-hidden="true">
        {data
          .filter((d) => d.label)
          .map((d) => (
            <span key={d.date}>{d.label}</span>
          ))}
      </div>
    </div>
  );
}
