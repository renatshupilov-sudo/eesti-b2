import { sanitizeDelayedChecks, seedDelayedChecks } from './delayedChecks';
import { splitAttempts } from './firstAttempts';
import { defaultState, mistakeId, STORAGE_KEY, STORAGE_SCHEMA_VERSION, type AttemptRecord, type MistakeRecord, type StoredState } from './schema';
import { attemptRecordSchema, mistakeRecordSchema } from './records';
import type { Lang } from '../../types/content';

/** Keeps history bounded so LocalStorage (≈5 MB) never fills up. */
export const MAX_ATTEMPTS = 1000;

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * migrations[n] upgrades data from schema version n to n + 1.
 * V2 adds topic-based delayed checks without changing existing records.
 */
const migrations: Record<number, Migration> = {
  2: raw => ({ ...raw, schemaVersion: 3 }),
  1: raw => ({ ...raw, schemaVersion: 2, delayedChecks: seedDelayedChecks(Object.values(sanitizeMistakes(raw.mistakes))) }),
};

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * How stored data was read:
 * - `empty`: nothing stored yet;
 * - `ok`: read (and possibly upgraded) successfully;
 * - `newer`: written by a newer app version (or no migration path) — the raw data
 *   must not be overwritten until the user explicitly resets progress;
 * - `corrupt`: unreadable; the raw text is copied to BACKUP_KEY before any write;
 * - `unavailable`: the browser refuses access to LocalStorage.
 */
export type LoadStatus = 'empty' | 'ok' | 'newer' | 'corrupt' | 'unavailable';

export interface LoadResult {
  state: StoredState;
  status: LoadStatus;
}

/** Where unreadable stored data is kept so it is never silently lost. */
export const BACKUP_KEY = `${STORAGE_KEY}:backup`;

/** Upgrades and sanitises unknown stored data and reports what happened. Never throws. */
export function migrateWithStatus(raw: unknown, fallbackLang: Lang = 'et'): LoadResult {
  const fresh = defaultState(fallbackLang);
  if (!isObject(raw) || typeof raw.schemaVersion !== 'number' || !Number.isInteger(raw.schemaVersion) || raw.schemaVersion < 1) {
    return { state: fresh, status: 'corrupt' };
  }

  let data: Record<string, unknown> = raw;
  let version = raw.schemaVersion;
  // Written by a newer app version: do not guess, and do not overwrite (see LoadStatus).
  if (version > STORAGE_SCHEMA_VERSION) return { state: fresh, status: 'newer' };
  while (version < STORAGE_SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) return { state: fresh, status: 'newer' };
    data = step(data);
    version++;
  }

  const settings = isObject(data.settings) ? data.settings : {};
  const lang = settings.lang === 'ru' || settings.lang === 'et' ? settings.lang : fresh.settings.lang;
  const theme =
    settings.theme === 'light' || settings.theme === 'dark' || settings.theme === 'system' ? settings.theme : 'system';

  const all = sanitizeAttempts(data.attempts, false);
  const archived = sanitizeAttempts(data.firstAttempts, false);
  const firstAttempts = splitAttempts([...archived, ...all]).first.map(a => ({ ...a, firstAttempt: true }));
  // Match a retained archive entry to at most one history row, including equal timestamps.
  const firstById = new Map(firstAttempts.map(a => [a.exerciseId, a]));
  const matched = new Set<string>();
  const attempts = all.map(a => {
    const original = firstById.get(a.exerciseId);
    const first = a.firstAttempt !== false && !matched.has(a.exerciseId) && original?.date === a.date &&
      original.exerciseVersion === a.exerciseVersion && original.total === a.total && original.correct === a.correct &&
      original.incorrect === a.incorrect && original.unanswered === a.unanswered && (original.unverified ?? 0) === (a.unverified ?? 0);
    if (first) matched.add(a.exerciseId);
    return { ...a, firstAttempt: first };
  });
  return {
    state: {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      settings: { lang, theme },
      attempts: attempts.slice(-MAX_ATTEMPTS),
      ...(firstAttempts.length ? { firstAttempts } : {}),
      mistakes: sanitizeMistakes(data.mistakes),
      ...(data.delayedChecks !== undefined ? { delayedChecks: sanitizeDelayedChecks(data.delayedChecks) } : {}),
    },
    status: 'ok',
  };
}

/** Upgrades and sanitises unknown stored data. Never throws. */
export function migrate(raw: unknown, fallbackLang: Lang = 'et'): StoredState {
  return migrateWithStatus(raw, fallbackLang).state;
}

/** Keeps only well-formed attempt records (bounded to MAX_ATTEMPTS, newest kept). */
export function sanitizeAttempts(raw: unknown, bounded = true): AttemptRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: AttemptRecord[] = [];
  for (const item of raw) {
    const r = attemptRecordSchema.safeParse(item);
    if (r.success) valid.push(r.data);
  }
  return bounded ? valid.slice(-MAX_ATTEMPTS) : valid;
}

/**
 * Keeps only well-formed mistake records stored under their canonical key
 * `${exerciseId}::${slotKey}`. The result has no prototype, so keys such as
 * "__proto__" from tampered data can never touch Object.prototype.
 */
export function sanitizeMistakes(raw: unknown): Record<string, MistakeRecord> {
  const out: Record<string, MistakeRecord> = Object.create(null);
  if (!isObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    const r = mistakeRecordSchema.safeParse(value);
    if (r.success && r.data.id === key && key === mistakeId(r.data.exerciseId, r.data.slotKey)) out[key] = r.data;
  }
  return out;
}

function browserLang(): Lang {
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ru')) return 'ru';
  return 'et';
}

/** A Storage object, null/undefined for "no storage", or a function that returns one. */
export type StorageSource = Storage | null | undefined | (() => Storage | null | undefined);

/**
 * Reading `globalThis.localStorage` itself throws a SecurityError when the
 * browser blocks storage (e.g. Safari with all cookies blocked, sandboxed
 * iframes), so it is resolved lazily, inside try/catch.
 */
const defaultStorage = (): Storage | undefined => globalThis.localStorage;

function resolve(source: StorageSource): Storage | null | undefined {
  return typeof source === 'function' ? source() : source;
}

export function loadStateWithStatus(source: StorageSource = defaultStorage): LoadResult {
  const lang = browserLang();
  let storage: Storage | null | undefined;
  try {
    storage = resolve(source);
  } catch {
    return { state: defaultState(lang), status: 'unavailable' };
  }
  if (!storage) return { state: defaultState(lang), status: 'unavailable' };

  let text: string | null;
  try {
    text = storage.getItem(STORAGE_KEY);
  } catch {
    return { state: defaultState(lang), status: 'unavailable' };
  }
  if (text === null) return { state: defaultState(lang), status: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  const result = migrateWithStatus(parsed, lang);
  const partial = result.status === 'ok' && isObject(parsed) && (
    (parsed.attempts !== undefined && (!Array.isArray(parsed.attempts) || sanitizeAttempts(parsed.attempts,false).length !== parsed.attempts.length)) ||
    (parsed.firstAttempts !== undefined && (!Array.isArray(parsed.firstAttempts) || sanitizeAttempts(parsed.firstAttempts,false).length !== parsed.firstAttempts.length)) ||
    (parsed.mistakes !== undefined && (!isObject(parsed.mistakes) || Object.keys(sanitizeMistakes(parsed.mistakes)).length !== Object.keys(parsed.mistakes).length)) ||
    (parsed.delayedChecks !== undefined && (!isObject(parsed.delayedChecks) || Object.keys(sanitizeDelayedChecks(parsed.delayedChecks)).length !== Object.keys(parsed.delayedChecks).length))
  );
  if (result.status === 'corrupt' || partial) {
    // Keep the unreadable text so it can still be recovered by hand. If even the
    // backup cannot be written, treat the data like `newer`: never overwrite it.
    try {
      const existing = storage.getItem(BACKUP_KEY);
      if (existing === null || existing === text) storage.setItem(BACKUP_KEY, text);
      else {
        let n = 1;
        while (storage.getItem(BACKUP_KEY + ':' + n) !== null && storage.getItem(BACKUP_KEY + ':' + n) !== text) n++;
        storage.setItem(BACKUP_KEY + ':' + n, text);
      }
    } catch {
      return { state: result.state, status: 'newer' };
    }
  }
  return partial ? { ...result, status: 'corrupt' } : result;
}

export function loadState(source: StorageSource = defaultStorage): StoredState {
  return loadStateWithStatus(source).state;
}

/** Returns false when nothing was saved (no storage, blocked storage, quota exceeded). */
export function saveState(state: StoredState, source: StorageSource = defaultStorage): boolean {
  try {
    const storage = resolve(source);
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // Private mode or quota exceeded: the app keeps working in memory.
    return false;
  }
}
