import FocusPicker from '../FocusPicker';
import { ChevronIcon } from '../icons';
import Pills from '../Pills';
import AccentPicker from './AccentPicker';
import { useSettings } from '../../settings';
import { SECTIONS, TAB_LABELS, moveTab, usesArea, visibleTabs } from '../../utils/features';
import { NUTRIENTS } from '../../utils/stats';
import { THEMES, themeKey } from '../../utils/theme';

function Switch({ label, checked, onChange }) {
  return (
    <div className="setting-row">
      <span>{label}</span>
      <button
        className={`switch${checked ? ' on' : ''}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

const without = (list, item) => list.filter((other) => other !== item);

export default function CustomizeSettings() {
  const { settings, updateSettings } = useSettings();
  const { focus, hiddenSections, hiddenNutrients } = settings;
  const tabs = visibleTabs(settings);
  const sections = SECTIONS.filter(({ area }) => usesArea(settings, area));

  // on: whether it should show
  const toggle = (setting, key, on) => {
    const rest = without(settings[setting], key);
    updateSettings({ [setting]: on ? rest : [...rest, key] });
  };

  return (
    <div className="section">
      <div className="form-card">
        <h3 className="card-title">What do you track?</h3>
        <FocusPicker value={focus} onChange={(next) => updateSettings({ focus: next })} />
        <p className="setting-hint">
          {focus === 'both'
            ? 'You see everything.'
            : `${focus === 'diet' ? 'Fitness' : 'Diet'} is hidden. Nothing gets deleted, and it all comes back if you switch.`}
        </p>
      </div>
      <div className="form-card setting-group">
        <h3 className="card-title">Theme</h3>
        <div className="theme-grid">
          {THEMES.map(({ key, label }) => (
            <button
              key={key}
              className={`theme-option${themeKey(settings.theme) === key ? ' active' : ''}`}
              aria-pressed={themeKey(settings.theme) === key}
              onClick={() => updateSettings({ theme: key })}
            >
              <span className="theme-preview" data-theme={key}>
                <span />
                <span />
                <span />
              </span>
              {label}
            </button>
          ))}
        </div>
        <AccentPicker />
      </div>
      <div className="form-card setting-group">
        <h3 className="card-title">Tabs</h3>
        {tabs.map((id, i) => (
          <div key={id} className="setting-row">
            <span>{TAB_LABELS[id]}</span>
            <span className="layout-arrows">
              <button
                onClick={() => updateSettings({ tabOrder: moveTab(settings, id, -1) })}
                disabled={i === 0}
                aria-label={`Move ${TAB_LABELS[id]} up`}
              >
                <ChevronIcon />
              </button>
              <button
                onClick={() => updateSettings({ tabOrder: moveTab(settings, id, 1) })}
                disabled={i === tabs.length - 1}
                aria-label={`Move ${TAB_LABELS[id]} down`}
              >
                <ChevronIcon className="down" />
              </button>
            </span>
          </div>
        ))}
        <h3 className="card-title setting-group">Open the app on</h3>
        <Pills
          options={tabs.map((id) => ({ key: id, label: TAB_LABELS[id] }))}
          value={tabs.includes(settings.startTab) ? settings.startTab : tabs[0]}
          onChange={(startTab) => updateSettings({ startTab })}
        />
      </div>
      <div className="form-card setting-group">
        <h3 className="card-title">Sections</h3>
        <p className="setting-hint">Turning one off hides it everywhere. Your data stays.</p>
        {sections.map(({ key, label }) => (
          <Switch
            key={key}
            label={label}
            checked={!hiddenSections.includes(key)}
            onChange={(on) => toggle('hiddenSections', key, on)}
          />
        ))}
      </div>
      {usesArea(settings, 'diet') && (
        <div className="form-card setting-group">
          <h3 className="card-title">Nutrients</h3>
          <p className="setting-hint">Hidden ones still get saved with each food.</p>
          {NUTRIENTS.filter(({ key }) => key !== 'calories').map(({ key, label }) => (
            <Switch
              key={key}
              label={label}
              checked={!hiddenNutrients.includes(key)}
              onChange={(on) => toggle('hiddenNutrients', key, on)}
            />
          ))}
        </div>
      )}
      <p className="setting-hint setting-group">
        To move or hide cards, tap Edit on Overview or Progress.
      </p>
    </div>
  );
}
