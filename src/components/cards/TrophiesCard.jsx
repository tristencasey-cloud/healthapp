import { useMemo } from 'react';
import { useSettings } from '../../settings';
import { useExercises } from '../../useHistory';
import { compact } from '../../utils/format';
import { trophies } from '../../utils/trophies';
import Card from '../Card';
import { TrophyIcon } from '../icons';
import HalfCard from './HalfCard';

const amount = (n, unit) => `${compact(n)}${unit ? ` ${unit}` : ''}`;

function TrophiesCard({ area, history, goals, size }) {
  const { settings } = useSettings();
  const exercises = useExercises(history);
  const list = useMemo(
    () => trophies(area, history, exercises, goals, settings),
    [area, history, exercises, goals, settings]
  );
  const earned = list.reduce((sum, t) => sum + t.level, 0);
  const total = list.reduce((sum, t) => sum + t.levels, 0);

  if (size === 'half') {
    const closest = [...list].filter((t) => t.next).sort((a, b) => b.progress - a.progress)[0];
    return (
      <HalfCard
        title="Trophies"
        value={earned}
        unit={`of ${total}`}
        note={
          closest && `Next: ${amount(closest.next, closest.unit)} ${closest.label.toLowerCase()}`
        }
      />
    );
  }

  return (
    <Card title="Trophies" action={<span className="card-note">{`${earned} of ${total}`}</span>}>
      <div className="trophies">
        {list.map(({ id, label, unit, value, earned: tier, next, progress, level, levels }) => (
          <div key={id} className={`trophy${tier ? '' : ' locked'}`}>
            <span className="trophy-icon">
              <TrophyIcon size={22} />
            </span>
            <span className="trophy-main">
              <span className="trophy-title">{tier ? amount(tier, unit) : 'Not yet'}</span>
              <span className="trophy-label">{label}</span>
              <span className="share-track">
                <span style={{ width: `${Math.min(progress, 1) * 100}%` }} />
              </span>
              <span className="trophy-next">
                {next ? `${compact(value)} of ${compact(next)}` : `All ${levels} earned`}
                <span className="visually-hidden">, level {level}</span>
              </span>
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export const FitnessTrophies = (props) => <TrophiesCard area="fitness" {...props} />;
export const DietTrophies = (props) => <TrophiesCard area="diet" {...props} />;
