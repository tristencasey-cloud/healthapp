import { useState } from 'react';
import CardGrid from '../components/CardGrid';
import { DIET_CARDS, FITNESS_CARDS } from '../components/cards/progressCards';
import { useSettings } from '../settings';
import { useHistory } from '../useHistory';
import { RANGES } from '../utils/ranges';

const AREAS = [
  { key: 'fitness', label: 'Fitness', cards: FITNESS_CARDS },
  { key: 'diet', label: 'Diet', cards: DIET_CARDS },
];

export default function Progress({ onOpen }) {
  const { settings, updateSettings } = useSettings();
  const history = useHistory();
  const [range, setRange] = useState('3m');

  const areaKey = settings.focus === 'both' ? settings.progressArea : settings.focus;
  const area = AREAS.find((a) => a.key === areaKey);

  return (
    <div className="page progress-page">
      <h1 className="page-title">Progress</h1>
      {settings.focus === 'both' && (
        <div className="tab-row">
          {AREAS.map(({ key, label }) => (
            <button
              key={key}
              className={`tab-btn ${areaKey === key ? 'active' : ''}`}
              onClick={() => updateSettings({ progressArea: key })}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="progress-sort-pills range-pills">
        {RANGES.map(({ key, label }) => (
          <button
            key={key}
            className={`sort-pill ${range === key ? 'active' : ''}`}
            onClick={() => setRange(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {history && (
        <CardGrid
          key={areaKey}
          page={`progress-${areaKey}`}
          cards={area.cards}
          cardProps={{ history, range, onOpen }}
        />
      )}
    </div>
  );
}
