import { CHANGELOG } from '../utils/changelog';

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
