import { getProfile } from '../storage';
import { BODY_SHAPES } from './bodyShapes';

// Front and back figure. colors: { muscle: css color }, the rest stay blank.
// Hidden from screen readers, so always pair it with a list of the same muscles.
export default function BodyMap({ colors, onSelect }) {
  const body = BODY_SHAPES[getProfile().sex === 'female' ? 'female' : 'male'];
  return (
    <div className="body-map" aria-hidden="true">
      {[body.front, body.back].map(({ viewBox, rest, muscles }) => (
        <svg key={viewBox} viewBox={viewBox}>
          <path className="body-rest" d={rest} />
          {Object.entries(muscles).map(([key, d]) => (
            <path
              key={key}
              className={`body-muscle${onSelect ? ' tappable' : ''}`}
              data-muscle={key}
              d={d}
              style={colors[key] && { fill: colors[key] }}
              onClick={onSelect && (() => onSelect(key))}
            />
          ))}
        </svg>
      ))}
    </div>
  );
}
