import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exercise, Lang } from '../types/content';
import type { SlotResult } from '../engine/evaluate';
import { dictionaries, type Messages } from '../i18n';
import { loadStateWithStatus, saveState, type LoadResult } from '../services/storage/storage';
import { recordAttempt, resetProgress } from '../services/storage/progress';
import type { StoredState, ThemePreference } from '../services/storage/schema';

interface AppState {
  state: StoredState;
  lang: Lang;
  t: Messages;
  /** True only when the latest state was actually written to LocalStorage. */
  storageOk: boolean;
  /**
   * - `saved`: progress is persisted;
   * - `failed`: the browser refused the write (blocked storage, quota);
   * - `protected`: stored data comes from a newer app version (or could not be
   *   backed up) and is left untouched until the user resets progress.
   */
  persistence: Persistence;
  recovered: boolean;
  setLang: (lang: Lang) => void;
  setTheme: (theme: ThemePreference) => void;
  record: (exercise: Exercise, results: readonly SlotResult[], checkTopic?: string) => void;
  reset: () => void;
}

export type Persistence = 'saved' | 'failed' | 'protected';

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
  const [loaded] = useState<LoadResult>(() => (initial ? { state: initial, status: 'ok' } : loadStateWithStatus()));
  const [state, setState] = useState<StoredState>(loaded.state);
  // Newer-version data must never be overwritten implicitly; only reset() unlocks writes.
  const [writable, setWritable] = useState(loaded.status !== 'newer');
  const [persistence, setPersistence] = useState<Persistence>(writable ? 'saved' : 'protected');

  useEffect(() => {
    if (!writable) {
      setPersistence('protected');
      return;
    }
    setPersistence(saveState(state) ? 'saved' : 'failed');
  }, [state, writable]);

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
    (exercise: Exercise, results: readonly SlotResult[], checkTopic?: string) => setState((s) => recordAttempt(s, exercise, results, new Date(), checkTopic)),
    [],
  );
  const reset = useCallback(() => {
    setWritable(true);
    setState((s) => resetProgress(s));
  }, []);

  const value = useMemo<AppState>(
    () => ({
      state,
      lang: state.settings.lang,
      t: dictionaries[state.settings.lang],
      storageOk: persistence === 'saved',
      persistence,
      recovered: loaded.status === 'corrupt',
      setLang,
      setTheme,
      record,
      reset,
    }),
    [state, persistence, loaded.status, setLang, setTheme, record, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}
