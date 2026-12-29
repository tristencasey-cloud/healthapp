import { useRef } from 'react';

// Rounds the top of the axis up to a clean number with 2 to 4 even steps
function axisTicks(max) {
  const rough = (max || 1) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough);
  const count = Math.ceil(max / step) || 1;
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

// One bar per day. Tap or drag across to pick one. data: [{ date, value, label }],
// where value is null for a day with nothing logged.
export default function BarChart({ data, goal, color, selected, onSelect, description }) {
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
            {t.toLocaleString()}
          </span>
        ))}
      </div>
      <div
        ref={plotRef}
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
