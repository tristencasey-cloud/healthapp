import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SettingsIcon } from './components/icons';
import BottomNav from './components/BottomNav';
import { ToastContainer } from './components/Toast';
import { getProfilePhoto, hasSavedAnything } from './storage';
import { hasAnyLogs } from './db';
import { SettingsProvider, useSettings } from './settings';
import Overview from './pages/Overview';
import Fitness from './pages/Fitness';
import Diet from './pages/Diet';
import Progress from './pages/Progress';
import Profile from './pages/Profile';
import Changelog from './pages/Changelog';
import CardPage from './pages/CardPage';
import ExercisePage from './pages/ExercisePage';
import MusclePage from './pages/MusclePage';
import Welcome from './pages/Welcome';
import { VERSION, VERSION_LABEL } from './utils/changelog';
import { visibleTabs } from './utils/features';
import { localDateStr } from './utils/helpers';
import { applyTheme } from './utils/theme';
import './App.css';

const TAB_PAGES = { overview: Overview, fitness: Fitness, diet: Diet, progress: Progress };

// Full pages that open on top of a tab
const PAGES = {
  settings: Profile,
  changelog: Changelog,
  muscle: MusclePage,
  exercise: ExercisePage,
  card: CardPage,
};

// Horizontal drags in here belong to the element, not to tab switching
const NO_SWIPE = 'input, textarea, select, .recent-foods, [data-no-swipe]';

function Shell() {
  const { settings, updateSettings } = useSettings();
  const tabs = visibleTabs(settings);
  const [chosenTab, setTab] = useState(settings.startTab);
  const tab = tabs.includes(chosenTab) ? chosenTab : tabs[0];
  // Pages open on top of the tab, last one on screen: [{ type, ...props }]
  const [stack, setStack] = useState([]);
  const [wentBack, setWentBack] = useState(false);
  const [pageKey, setPageKey] = useState(0);
  const [slideDir, setSlideDir] = useState(null);
  const [firstRun, setFirstRun] = useState(() => (hasSavedAnything() ? 'no' : 'checking'));
  const [hasNewVersion, setHasNewVersion] = useState(
    () => localStorage.getItem('lastSeenVersion') !== VERSION
  );
  const [headerPhoto, setHeaderPhoto] = useState(() => getProfilePhoto());
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const openedOn = useRef(localDateStr());
  // How far down each page was when another one opened over it
  const scrolls = useRef([]);
  const lastDepth = useRef(0);

  const top = stack[stack.length - 1]?.type;

  useLayoutEffect(
    () => applyTheme(settings.theme, settings.accentColor),
    [settings.theme, settings.accentColor]
  );

  // Ask what to track on a brand new install, never on one that has data
  useEffect(() => {
    if (firstRun === 'checking') hasAnyLogs().then((found) => setFirstRun(found ? 'no' : 'yes'));
  }, [firstRun]);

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

  const openPage = useCallback((page) => {
    scrolls.current.push(window.scrollY);
    setWentBack(false);
    setStack((pages) => [...pages, page]);
  }, []);

  const settingsOpen = stack.some((page) => page.type === 'settings');

  // Goals, body weight or the whole database may have changed in there
  function leaveSettings() {
    setPageKey((k) => k + 1);
    setHeaderPhoto(getProfilePhoto());
  }

  function goBack() {
    if (top === 'settings') leaveSettings();
    setWentBack(true);
    setStack((pages) => pages.slice(0, -1));
  }

  function closeAll() {
    if (settingsOpen) leaveSettings();
    scrolls.current = [];
    setStack([]);
  }

  function goToTab(next, direction = null) {
    closeAll();
    setWentBack(false);
    setSlideDir(direction);
    setTab(next);
  }

  // A page that opens starts at the top. Going back returns to where you were.
  useLayoutEffect(() => {
    if (stack.length > lastDepth.current) window.scrollTo(0, 0);
    else if (stack.length < lastDepth.current) window.scrollTo(0, scrolls.current.pop() || 0);
    lastDepth.current = stack.length;
  }, [stack.length]);

  function handleTouchStart(e) {
    // Popups render in a portal but their touches still bubble here through React
    const ignore =
      stack.length > 0 ||
      e.touches.length > 1 ||
      !e.currentTarget.contains(e.target) ||
      e.target.closest(NO_SWIPE);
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
    const next = tabs[tabs.indexOf(tab) + (dx < 0 ? 1 : -1)];
    if (next) goToTab(next, dx < 0 ? 'left' : 'right');
  }

  if (firstRun === 'checking') return null;
  if (firstRun === 'yes') {
    return (
      <div className="app">
        <Welcome
          onPick={(focus) => {
            updateSettings({ focus });
            setFirstRun('no');
          }}
        />
      </div>
    );
  }

  const TabPage = TAB_PAGES[tab];
  const layerClass = `page-transition${wentBack ? ' no-enter' : slideDir ? ` from-${slideDir}` : ''}`;

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-name">
          HealthApp
          <button
            className={`app-version${hasNewVersion ? ' app-version-new' : ''}`}
            onClick={() => {
              if (top === 'changelog') return;
              openPage({ type: 'changelog' });
              setHasNewVersion(false);
              localStorage.setItem('lastSeenVersion', VERSION);
            }}
          >
            {VERSION_LABEL}
          </button>
        </span>
        <button
          className="settings-btn"
          onClick={() => (settingsOpen ? goBack() : openPage({ type: 'settings' }))}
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
        {/* The tab stays mounted under an open page, so going back is instant */}
        <div key={`${tab}-${pageKey}`} className={layerClass} hidden={stack.length > 0}>
          <TabPage onOpen={openPage} onGoToTab={goToTab} />
        </div>
        {stack.map(({ type, ...props }, i) => {
          const Page = PAGES[type];
          return (
            <div
              key={type === 'settings' ? type : `${i}-${type}-${pageKey}`}
              className={`page-transition${wentBack ? ' no-enter' : ''}`}
              hidden={i < stack.length - 1}
            >
              <Page {...props} onOpen={openPage} onClose={goBack} />
            </div>
          );
        })}
      </main>
      {top !== 'settings' && (
        <BottomNav tabs={tabs} active={tab} onChange={(next) => goToTab(next)} />
      )}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <Shell />
    </SettingsProvider>
  );
}
