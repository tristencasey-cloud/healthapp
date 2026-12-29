import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { getSettings, saveSettings } from './storage';

const SettingsContext = createContext(null);

// App settings, shared so a change in Settings shows up everywhere right away
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(getSettings);
  const latest = useRef(settings);

  const updateSettings = useCallback((changes) => {
    latest.current = { ...latest.current, ...changes };
    saveSettings(latest.current);
    setSettings(latest.current);
  }, []);

  // For when something else wrote to storage, like importing a backup
  const reloadSettings = useCallback(() => {
    latest.current = getSettings();
    setSettings(latest.current);
  }, []);

  const value = useMemo(
    () => ({ settings, updateSettings, reloadSettings }),
    [settings, updateSettings, reloadSettings]
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
