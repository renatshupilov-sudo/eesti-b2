import { defaultState, STORAGE_KEY, STORAGE_SCHEMA_VERSION, type AttemptRecord, type MistakeRecord, type StoredState } from './schema';
import { attemptRecordSchema, mistakeRecordSchema } from './records';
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
    attempts: sanitizeAttempts(data.attempts),
    mistakes: sanitizeMistakes(data.mistakes),
  };
}

/** Keeps only well-formed attempt records (bounded to MAX_ATTEMPTS, newest kept). */
export function sanitizeAttempts(raw: unknown): AttemptRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: AttemptRecord[] = [];
  for (const item of raw) {
    const r = attemptRecordSchema.safeParse(item);
    if (r.success) valid.push(r.data);
  }
  return valid.slice(-MAX_ATTEMPTS);
}

/** Keeps only well-formed mistake records whose key matches their id. */
export function sanitizeMistakes(raw: unknown): Record<string, MistakeRecord> {
  if (!isObject(raw)) return {};
  const out: Record<string, MistakeRecord> = {};
  for (const [key, value] of Object.entries(raw)) {
    const r = mistakeRecordSchema.safeParse(value);
    if (r.success && r.data.id === key) out[key] = r.data;
  }
  return out;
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
