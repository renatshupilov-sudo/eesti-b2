import { defaultState, STORAGE_KEY, STORAGE_SCHEMA_VERSION, type StoredState } from './schema';
import type { Lang } from '../../types/content';

/** Keeps history bounded so LocalStorage (≈5 MB) never fills up. */
export const MAX_ATTEMPTS = 1000;

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * migrations[n] upgrades data from schema version n to n + 1.
 * Version 1 is the first released schema, so the table is empty for now.
 */
const migrations: Record<number, Migration> = {};

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Upgrades and sanitises unknown stored data. Never throws. */
export function migrate(raw: unknown, fallbackLang: Lang = 'et'): StoredState {
  const fresh = defaultState(fallbackLang);
  if (!isObject(raw) || typeof raw.schemaVersion !== 'number') return fresh;

  let data: Record<string, unknown> = raw;
  let version = raw.schemaVersion;
  if (version > STORAGE_SCHEMA_VERSION) return fresh; // written by a newer app version; do not guess
  while (version < STORAGE_SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) return fresh;
    data = step(data);
    version++;
  }

  const settings = isObject(data.settings) ? data.settings : {};
  const lang = settings.lang === 'ru' || settings.lang === 'et' ? settings.lang : fresh.settings.lang;
  const theme =
    settings.theme === 'light' || settings.theme === 'dark' || settings.theme === 'system' ? settings.theme : 'system';

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    settings: { lang, theme },
    attempts: Array.isArray(data.attempts) ? (data.attempts as StoredState['attempts']).slice(-MAX_ATTEMPTS) : [],
    mistakes: isObject(data.mistakes) ? (data.mistakes as StoredState['mistakes']) : {},
  };
}

function browserLang(): Lang {
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ru')) return 'ru';
  return 'et';
}

export function loadState(storage: Storage | undefined = globalThis.localStorage): StoredState {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    if (!text) return defaultState(browserLang());
    return migrate(JSON.parse(text), browserLang());
  } catch {
    return defaultState(browserLang());
  }
}

export function saveState(state: StoredState, storage: Storage | undefined = globalThis.localStorage): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // Private mode or quota exceeded: the app keeps working in memory.
    return false;
  }
}
