import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { settingsService } from '../services/settings/settingsService';
import { createTranslator } from '../locales';
import { formatCurrency } from '../utils/format';
import { DEFAULT_LANGUAGE, DEFAULT_PROFILE } from '../constants/app';

const SettingsContext = createContext(null);

const THEME_MEDIA = '(prefers-color-scheme: dark)';

function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const resolved =
    theme === 'system'
      ? window.matchMedia?.(THEME_MEDIA).matches
        ? 'dark'
        : 'light'
      : theme;
  root.dataset.theme = resolved;
}

export function SettingsProvider({ children }) {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);

  const language = profile?.language || DEFAULT_LANGUAGE;
  const t = useMemo(() => createTranslator(language), [language]);

  const loadProfile = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const data = await settingsService.getProfile();
      setProfile({ ...DEFAULT_PROFILE, ...data });
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    applyTheme(profile?.theme || 'light');
  }, [profile?.theme]);

  const updateProfile = useCallback(async (patch) => {
    // Optimistic local update so the UI reacts instantly, then persist.
    setProfile((prev) => ({ ...prev, ...patch }));
    try {
      const updated = await settingsService.updateProfile(patch);
      setProfile((prev) => ({ ...DEFAULT_PROFILE, ...prev, ...updated }));
      return updated;
    } catch (err) {
      setError(err);
      throw err;
    }
  }, []);

  const setLanguage = useCallback(
    (nextLanguage) => updateProfile({ language: nextLanguage }),
    [updateProfile]
  );

  const setPreference = useCallback(
    (key, value) => updateProfile({ [key]: value }),
    [updateProfile]
  );

  const setNotificationPreference = useCallback(
    (key, value) => updateProfile({ notifications: { ...(profile?.notifications || {}), [key]: value } }),
    [updateProfile, profile?.notifications]
  );

  const resetDemoData = useCallback(async () => {
    await settingsService.resetDemoData();
    await loadProfile();
  }, [loadProfile]);

  /** Currency formatter that respects the user's currency preference. */
  const formatMoney = useCallback(
    (value, options = {}) => formatCurrency(value, { currency: profile?.currency || 'INR', ...options }),
    [profile?.currency]
  );

  const value = useMemo(
    () => ({
      profile,
      status,
      error,
      language,
      t,
      formatMoney,
      loadProfile,
      updateProfile,
      setLanguage,
      setPreference,
      setNotificationPreference,
      resetDemoData,
    }),
    [
      profile,
      status,
      error,
      language,
      t,
      formatMoney,
      loadProfile,
      updateProfile,
      setLanguage,
      setPreference,
      setNotificationPreference,
      resetDemoData,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside a SettingsProvider');
  return context;
}

/** Convenience hook returning just the translator + language controls. */
export function useTranslation() {
  const { t, language, setLanguage } = useSettings();
  return { t, language, setLanguage };
}

export default SettingsContext;
