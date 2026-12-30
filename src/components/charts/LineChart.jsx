import { useId, useRef } from 'react';
import { formatDate } from '../../utils/helpers';
import { dayNumber } from '../../utils/ranges';
import { compact } from '../../utils/format';
import { rangeTicks, useWidth } from './axis';

const PAD = { top: 10, right: 8, bottom: 10 };

// Values over time, spaced by date. Drag across to read them.
// points: [{ date, value }], drawn as a line, or as dots when there's a trend line
// marks: dates to ring, like PRs
export default function LineChart(props) {
  if ((props.trend || props.points).length < 2) {
    return <p className="chart-empty">One entry so far. The graph starts with the next one.</p>;
  }
  return <Plot {...props} />;
}

function Plot({
  points,
  trend,
  marks = [],
  goal,
  color = 'var(--accent)',
  from,
  to,
  height = 180,
  selected,
  onSelect,
  description,
}) {
  const [ref, width] = useWidth();
  const plotRef = useRef(null);
  const gradientId = useId();

  const line = trend || points;
  const values = [...points, ...(trend || [])].map((p) => p.value);
  if (goal) values.push(goal);
  const ticks = rangeTicks(Math.min(...values), Math.max(...values));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];

  const start = dayNumber(from ?? points[0].date);
  const end = Math.max(dayNumber(to ?? points[points.length - 1].date), start + 1);
  const x = (date) => 4 + ((dayNumber(date) - start) / (end - start)) * (width - 4 - PAD.right);
  const y = (value) =>
    PAD.top + (1 - (value - low) / (high - low)) * (height - PAD.top - PAD.bottom);
  const path = line.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)},${y(p.value)}`).join('');

  function pick(e) {
    const at = e.clientX - plotRef.current.getBoundingClientRect().left;
    const nearest = line.reduce((a, b) =>
      Math.abs(x(b.date) - at) < Math.abs(x(a.date) - at) ? b : a
    );
    onSelect(nearest.date);
  }

  function handleKey(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = line.findIndex((p) => p.date === selected);
    const next = line[at === -1 ? line.length - 1 : at + step];
    if (next) onSelect(next.date);
  }

  const picked = line.find((p) => p.date === selected);
  const newest = line[line.length - 1];
  const showDots = !trend && points.length <= 30;

  return (
    <div className="line-chart">
      <div className="line-chart-axis" style={{ height }} aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ top: y(t) }}>
            {compact(t)}
          </span>
        ))}
      </div>
      <div
        ref={(el) => {
          ref.current = el;
          plotRef.current = el;
        }}
        className="line-chart-plot"
        style={{ height }}
        role="group"
        aria-label={description}
        tabIndex={0}
        data-no-swipe
        onKeyDown={handleKey}
        onPointerDown={pick}
        onPointerMove={(e) => e.buttons > 0 && pick(e)}
      >
        {width > 0 && (
          <svg width={width} height={height}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <line key={t} className="chart-grid" x1="0" x2={width} y1={y(t)} y2={y(t)} />
            ))}
            {goal > 0 && (
              <line className="chart-goal" x1="0" x2={width} y1={y(goal)} y2={y(goal)} />
            )}
            <path
              d={`${path}L${x(newest.date)},${y(low)}L${x(line[0].date)},${y(low)}Z`}
              fill={`url(#${gradientId})`}
            />
            {trend &&
              points.map((p) => (
                <circle key={p.date} className="chart-dot" cx={x(p.date)} cy={y(p.value)} r="2" />
              ))}
            <path className="chart-line" d={path} stroke={color} />
            {showDots &&
              points.map((p) => (
                <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r="2.5" fill={color} />
              ))}
            {points
              .filter((p) => marks.includes(p.date))
              .map((p) => (
                <circle
                  key={p.date}
                  className="chart-mark"
                  cx={x(p.date)}
                  cy={y(p.value)}
                  r="4.5"
                  stroke={color}
                />
              ))}
            {picked && (
              <line
                className="chart-cursor"
                x1={x(picked.date)}
                x2={x(picked.date)}
                y1="0"
                y2={height}
              />
            )}
            <circle
              className="chart-end"
              cx={x((picked || newest).date)}
              cy={y((picked || newest).value)}
              r="5"
              fill={color}
            />
          </svg>
        )}
      </div>
      <div className="line-chart-labels" aria-hidden="true">
        <span>{formatDate(from ?? points[0].date)}</span>
        <span>{formatDate(to ?? newest.date)}</span>
      </div>
    </div>
  );
}
