import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exercise, Lang } from '../types/content';
import type { SlotResult } from '../engine/evaluate';
import { dictionaries, type Messages } from '../i18n';
import { loadState, saveState } from '../services/storage/storage';
import { recordAttempt, resetProgress } from '../services/storage/progress';
import type { StoredState, ThemePreference } from '../services/storage/schema';

interface AppState {
  state: StoredState;
  lang: Lang;
  t: Messages;
  storageOk: boolean;
  setLang: (lang: Lang) => void;
  setTheme: (theme: ThemePreference) => void;
  record: (exercise: Exercise, results: readonly SlotResult[]) => void;
  reset: () => void;
}

const Ctx = createContext<AppState | null>(null);

function prefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;
}

export function isDarkTheme(theme: ThemePreference): boolean {
  return theme === 'dark' || (theme === 'system' && prefersDark());
}

export function applyTheme(theme: ThemePreference): void {
  const dark = isDarkTheme(theme);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function AppStateProvider({ children, initial }: { children: ReactNode; initial?: StoredState }) {
  const [state, setState] = useState<StoredState>(() => initial ?? loadState());
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    setStorageOk(saveState(state));
  }, [state]);

  useEffect(() => {
    document.documentElement.lang = state.settings.lang;
  }, [state.settings.lang]);

  useEffect(() => {
    applyTheme(state.settings.theme);
    if (state.settings.theme !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [state.settings.theme]);

  const setLang = useCallback((lang: Lang) => setState((s) => ({ ...s, settings: { ...s.settings, lang } })), []);
  const setTheme = useCallback(
    (theme: ThemePreference) => setState((s) => ({ ...s, settings: { ...s.settings, theme } })),
    [],
  );
  const record = useCallback(
    (exercise: Exercise, results: readonly SlotResult[]) => setState((s) => recordAttempt(s, exercise, results)),
    [],
  );
  const reset = useCallback(() => setState((s) => resetProgress(s)), []);

  const value = useMemo<AppState>(
    () => ({
      state,
      lang: state.settings.lang,
      t: dictionaries[state.settings.lang],
      storageOk,
      setLang,
      setTheme,
      record,
      reset,
    }),
    [state, storageOk, setLang, setTheme, record, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}
