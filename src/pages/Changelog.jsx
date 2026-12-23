const CHANGELOG = [
  {
    version: '0.9.3',
    date: 'Apr 10, 2026',
    changes: [
      'Cardio tab redesigned with card-based layout and stat chips',
      'Progress tab redesigned with card-based exercise cards showing large PR, trend delta, and expandable session history',
    ],
  },
  {
    version: '0.9.2',
    date: 'Apr 8, 2026',
    changes: [
      'Toast notifications replace inline flash messages throughout the app',
      'Skeleton loader for food search — shimmer cards while USDA API responds',
      'Animated checkboxes in template exercise checklist',
      'Smooth slide-in animation when expanding exercise history and food edit panels',
      'Start Workout button glows with accent color',
      'Split day pills and recent food chips pop when selected',
      'Form cards glow with accent color when an input is focused',
      'Nav bar version number glows when a new version is available',
      'Fixed nav bar animation glitch caused by iOS keyboard interactions',
    ],
  },
  {
    version: '0.9.1',
    date: 'Apr 4, 2026',
    changes: [
      'Fixed data import on iOS — replaced broken system confirm dialog with in-app confirmation panel',
    ],
  },
  {
    version: '0.9.0',
    date: 'Apr 4, 2026',
    changes: [
      'Swipe left/right to navigate between tabs',
      'Custom accent color picker with hex input',
      'Profile photo with crop tool',
      'Export and import data backup',
      'Last backup reminder in settings',
      'Cardio inline edit with Edit / Minimize buttons',
      'Warmup sets in lift editor (excluded from PRs)',
      'Progress tab muscle group grouping and sort controls',
      'Water goal bar no longer turns red when exceeded',
      'Nav bar spacing fixed on iOS browser mode',
      'Changelog viewer (this screen)',
    ],
  },
  {
    version: '0.8.5',
    date: 'Apr 2, 2026',
    changes: [
      'Per-set lift tracking with individual reps and weight',
      'Workout timer with start, end, and manual log',
      'iOS safe-area inset fixes for bottom nav',
      'UTC date rollover bug fixed — uses local date throughout',
      'Workout session time shown on Overview',
    ],
  },
  {
    version: '0.8.0',
    date: 'Mar 31, 2026',
    changes: ['Initial release'],
  },
];

export default function Changelog({ onClose }) {
  return (
    <div className="page profile-page">
      <div className="profile-header">
        <h1 className="page-title">What's New</h1>
        <button className="btn-close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="changelog-list">
        {CHANGELOG.map((entry, i) => (
          <div key={entry.version} className="changelog-entry">
            <div className="changelog-version-row">
              <span className="changelog-version">v{entry.version}</span>
              {i === 0 && <span className="changelog-badge">Latest</span>}
              <span className="changelog-date">{entry.date}</span>
            </div>
            <ul className="changelog-changes">
              {entry.changes.map((change, i2) => (
                <li key={i2}>{change}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
