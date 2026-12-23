import { useEffect, useRef, useState } from 'react';
import { SettingsIcon } from './components/icons';
import BottomNav from './components/BottomNav';
import { ToastContainer } from './components/Toast';
import { getProfilePhoto, getSettings } from './storage';
import Overview from './pages/Overview';
import Fitness from './pages/Fitness';
import Diet from './pages/Diet';
import Profile from './pages/Profile';
import Changelog from './pages/Changelog';
import './App.css';

function applyAccent(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  document.documentElement.style.setProperty('--accent', hex);
  document.documentElement.style.setProperty('--accent-soft', `rgba(${r},${g},${b},0.12)`);
  document.documentElement.style.setProperty('--accent-glow', `rgba(${r},${g},${b},0.25)`);
}

export default function App() {
  const [tab, setTab] = useState('overview');
  const [showProfile, setShowProfile] = useState(false);
  const [pageKey, setPageKey] = useState(0);
  const [slideDir, setSlideDir] = useState(null);
  const [showChangelog, setShowChangelog] = useState(false);
  const [hasNewVersion, setHasNewVersion] = useState(
    () => localStorage.getItem('lastSeenVersion') !== '0.9.3'
  );
  const [headerPhoto, setHeaderPhoto] = useState(() => getProfilePhoto());
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const TAB_ORDER = ['overview', 'fitness', 'diet'];

  function handleTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }

  function handleTouchEnd(e) {
    if (touchStartX.current === null || showProfile) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    const idx = TAB_ORDER.indexOf(tab);
    if (dx < 0 && idx < TAB_ORDER.length - 1) {
      setSlideDir('left');
      setTab(TAB_ORDER[idx + 1]);
    } else {
      if (dx > 0 && idx > 0) {
        setSlideDir('right');
        setTab(TAB_ORDER[idx - 1]);
      }
    }
  }

  useEffect(() => {
    const s = getSettings();
    if (s.accentColor) {
      applyAccent(s.accentColor);
    }
  }, []);

  function renderPage() {
    switch (tab) {
      case 'fitness':
        return <Fitness />;
      case 'diet':
        return <Diet />;
      default:
        return <Overview />;
    }
  }
  return (
    <div className="app">
      <header className="app-header">
        <span className="app-name">
          HealthApp
          <button
            className={`app-version${hasNewVersion ? ' app-version-new' : ''}`}
            onClick={() => {
              setShowChangelog(true);
              setHasNewVersion(false);
              localStorage.setItem('lastSeenVersion', '0.9.3');
            }}
          >
            v{'0.9.3'}-{'4.10'}
          </button>
        </span>
        <button
          className="settings-btn"
          onClick={() => {
            if (showProfile) {
              setPageKey((k) => k + 1);
            }
            setShowProfile(!showProfile);
          }}
          title="Settings"
        >
          {headerPhoto ? (
            <img src={headerPhoto} className="header-pfp" alt="Profile" />
          ) : (
            <SettingsIcon size={22} />
          )}
        </button>
      </header>
      <main className="app-main" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div
          key={showProfile ? 'profile' : showChangelog ? 'changelog' : `${tab}-${pageKey}`}
          className={`page-transition${slideDir ? ` from-${slideDir}` : ''}`}
        >
          {showProfile ? (
            <Profile
              onClose={() => {
                setShowProfile(false);
                setPageKey((k) => k + 1);
                setHeaderPhoto(getProfilePhoto());
              }}
              onAccentChange={applyAccent}
            />
          ) : showChangelog ? (
            <Changelog onClose={() => setShowChangelog(false)} />
          ) : (
            renderPage()
          )}
        </div>
      </main>
      {!showProfile && (
        <BottomNav
          active={tab}
          onChange={(next) => {
            setSlideDir(null);
            setTab(next);
          }}
        />
      )}
      <ToastContainer />
    </div>
  );
}
