import { useState } from 'react';
import CardGrid from '../components/CardGrid';
import LayoutEditor from '../components/LayoutEditor';
import PageTitle from '../components/PageTitle';
import Pills from '../components/Pills';
import { DIET_CARDS, FITNESS_CARDS } from '../components/cards/progressCards';
import { getGoals } from '../storage';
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
  const [editing, setEditing] = useState(false);

  const areaKey = settings.focus === 'both' ? settings.progressArea : settings.focus;
  const area = AREAS.find((a) => a.key === areaKey);

  return (
    <div className="page progress-page">
      <PageTitle title="Progress" editing={editing} onToggle={() => setEditing(!editing)} />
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
      {editing ? (
        <LayoutEditor key={areaKey} page={`progress-${areaKey}`} cards={area.cards} />
      ) : (
        <>
          <Pills options={RANGES} value={range} onChange={setRange} className="range-pills" />
          {history && (
            <CardGrid
              key={areaKey}
              page={`progress-${areaKey}`}
              cards={area.cards}
              cardProps={{ history, goals: getGoals(), range, onOpen }}
            />
          )}
        </>
      )}
    </div>
  );
}
