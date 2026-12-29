import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SettingsIcon } from './components/icons';
import BottomNav from './components/BottomNav';
import { ToastContainer } from './components/Toast';
import { getProfilePhoto, getSettings } from './storage';
import Overview from './pages/Overview';
import Fitness from './pages/Fitness';
import Diet from './pages/Diet';
import Profile from './pages/Profile';
import Changelog from './pages/Changelog';
import History from './pages/History';
import { VERSION, VERSION_LABEL } from './utils/changelog';
import { localDateStr } from './utils/helpers';
import './App.css';

function applyAccent(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  document.documentElement.style.setProperty('--accent', hex);
  document.documentElement.style.setProperty('--accent-soft', `rgba(${r},${g},${b},0.12)`);
  document.documentElement.style.setProperty('--accent-glow', `rgba(${r},${g},${b},0.25)`);
}

// Before the first render, so the default orange never flashes
applyAccent(getSettings().accentColor);

const TAB_ORDER = ['overview', 'fitness', 'diet'];

export default function App() {
  const [tab, setTab] = useState('overview');
  const [showProfile, setShowProfile] = useState(false);
  const [pageKey, setPageKey] = useState(0);
  const [slideDir, setSlideDir] = useState(null);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [hasNewVersion, setHasNewVersion] = useState(
    () => localStorage.getItem('lastSeenVersion') !== VERSION
  );
  const [headerPhoto, setHeaderPhoto] = useState(() => getProfilePhoto());
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const openedOn = useRef(localDateStr());

  // iOS keeps the app in memory for days. If it comes back on a new day, reload
  // the page so "Today" really is today.
  useEffect(() => {
    function handleVisible() {
      const today = localDateStr();
      if (document.hidden || today === openedOn.current) return;
      openedOn.current = today;
      setPageKey((k) => k + 1);
    }
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, []);

  function handleTouchStart(e) {
    // Popups render in a portal but their touches still bubble here through React.
    // Inputs and the recent foods row need horizontal drags for themselves.
    const ignore =
      showProfile ||
      showChangelog ||
      showHistory ||
      e.touches.length > 1 ||
      !e.currentTarget.contains(e.target) ||
      e.target.closest('input, textarea, select, .recent-foods');
    touchStartX.current = ignore ? null : e.touches[0].clientX;
    touchStartY.current = ignore ? null : e.touches[0].clientY;
  }

  function handleTouchEnd(e) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    const next = TAB_ORDER[TAB_ORDER.indexOf(tab) + (dx < 0 ? 1 : -1)];
    if (!next) return;
    setSlideDir(dx < 0 ? 'left' : 'right');
    setTab(next);
  }

  function closeProfile() {
    setShowProfile(false);
    setPageKey((k) => k + 1);
    setHeaderPhoto(getProfilePhoto());
  }

  function renderPage() {
    switch (tab) {
      case 'fitness':
        return <Fitness />;
      case 'diet':
        return <Diet />;
      default:
        return <Overview onOpenHistory={() => setShowHistory(true)} />;
    }
  }

  const overlay = showProfile
    ? 'profile'
    : showChangelog
      ? 'changelog'
      : showHistory
        ? `history-${pageKey}`
        : null;

  // These open from partway down a page, so start them at the top
  useLayoutEffect(() => {
    if (overlay) window.scrollTo(0, 0);
  }, [overlay]);

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-name">
          HealthApp
          <button
            className={`app-version${hasNewVersion ? ' app-version-new' : ''}`}
            onClick={() => {
              if (showProfile) closeProfile();
              setShowChangelog(true);
              setHasNewVersion(false);
              localStorage.setItem('lastSeenVersion', VERSION);
            }}
          >
            {VERSION_LABEL}
          </button>
        </span>
        <button
          className="settings-btn"
          onClick={() => {
            if (showProfile) closeProfile();
            else setShowProfile(true);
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
          key={overlay ?? `${tab}-${pageKey}`}
          className={`page-transition${slideDir ? ` from-${slideDir}` : ''}`}
        >
          {showProfile ? (
            <Profile onClose={closeProfile} onAccentChange={applyAccent} />
          ) : showChangelog ? (
            <Changelog onClose={() => setShowChangelog(false)} />
          ) : showHistory ? (
            <History onClose={() => setShowHistory(false)} />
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
            setShowChangelog(false);
            setShowHistory(false);
            setTab(next);
          }}
        />
      )}
      <ToastContainer />
    </div>
  );
}
