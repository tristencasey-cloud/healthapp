import { TAB_LABELS } from '../utils/features';
import { OverviewIcon, FitnessIcon, DietIcon, ProgressIcon } from './icons';

const ICONS = {
  overview: OverviewIcon,
  fitness: FitnessIcon,
  diet: DietIcon,
  progress: ProgressIcon,
};

export default function BottomNav({ tabs, active, onChange }) {
  return (
    <nav className="bottom-nav">
      {tabs.map((id) => {
        const Icon = ICONS[id];
        return (
          <button
            key={id}
            className={`nav-tab ${active === id ? 'active' : ''}`}
            onClick={() => onChange(id)}
          >
            <span className="nav-icon">
              <Icon size={24} />
            </span>
            <span className="nav-label">{TAB_LABELS[id]}</span>
          </button>
        );
      })}
    </nav>
  );
}
