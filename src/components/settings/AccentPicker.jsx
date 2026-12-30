import { useState } from 'react';
import { useSettings } from '../../settings';

const ACCENT_PRESETS = [
  '#e8734a',
  '#3B82F6',
  '#8B5CF6',
  '#10B981',
  '#F43F5E',
  '#06B6D4',
  '#EC4899',
  '#F59E0B',
  '#84CC16',
  '#6366F1',
];

export default function AccentPicker() {
  const { settings, updateSettings } = useSettings();
  const [hexInput, setHexInput] = useState(settings.accentColor.replace('#', ''));

  function handleAccentChange(hex) {
    const color = hex.startsWith('#') ? hex : `#${hex}`;
    updateSettings({ accentColor: color });
    setHexInput(color.replace('#', ''));
  }

  function commitHexInput() {
    const raw = hexInput.trim();
    const hex = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      handleAccentChange(hex);
    } else {
      setHexInput(settings.accentColor.replace('#', ''));
    }
  }

  return (
    <>
      <h3 className="card-title">Accent color</h3>
      <div
        className="color-preview-strip"
        style={{
          background: settings.accentColor,
        }}
      >
        <span className="color-preview-label">Pick any color</span>
        <input
          type="color"
          value={settings.accentColor}
          onChange={(e) => handleAccentChange(e.target.value)}
          className="color-preview-input"
        />
      </div>
      <div className="hex-input-row">
        <span className="hex-hash">#</span>
        <input
          type="text"
          className="hex-input"
          value={hexInput.toUpperCase()}
          onChange={(e) => setHexInput(e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6))}
          onBlur={commitHexInput}
          onKeyDown={(e) => e.key === 'Enter' && commitHexInput()}
          placeholder="E8734A"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
        />
      </div>
      <span className="color-presets-label">Presets</span>
      <div className="color-swatch-grid">
        {ACCENT_PRESETS.map((color) => (
          <button
            key={color}
            className={`color-swatch ${settings.accentColor === color ? 'active' : ''}`}
            style={{
              background: color,
            }}
            onClick={() => handleAccentChange(color)}
          />
        ))}
      </div>
    </>
  );
}
