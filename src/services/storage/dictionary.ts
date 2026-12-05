import type { StorageSource } from './storage';
export const DICTIONARY_KEY = 'eesti-b2:dictionary:v1';
export type DictionaryResult = { ids: string[]; status: 'ok' | 'unavailable' | 'protected' };
const defaultStorage = () => globalThis.localStorage;
const resolve = (source: StorageSource) => typeof source === 'function' ? source() : source;
export function loadDictionary(source: StorageSource = defaultStorage): DictionaryResult {
  try {
    const storage = resolve(source);
    if (!storage) return { ids: [], status: 'unavailable' };
    const raw = storage.getItem(DICTIONARY_KEY);
    if (raw === null) return { ids: [], status: 'ok' };
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return { ids: [], status: 'protected' }; }
    if (!Array.isArray(value) || !value.every(id => typeof id === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))) {
      return { ids: [], status: 'protected' };
    }
    return { ids: [...new Set<string>(value)], status: 'ok' };
  } catch { return { ids: [], status: 'unavailable' }; }
}
export function saveDictionary(ids: readonly string[], source: StorageSource = defaultStorage): boolean {
  try {
    const storage = resolve(source);
    if (!storage || loadDictionary(storage).status !== 'ok') return false;
    storage.setItem(DICTIONARY_KEY, JSON.stringify([...new Set(ids)]));
    return true;
  } catch { return false; }
}

/** Explicit user-confirmed deletion, including unreadable data. */
export function clearDictionary(source: StorageSource = defaultStorage): boolean {
  try {
    const storage = resolve(source);
    if (!storage) return false;
    storage.removeItem(DICTIONARY_KEY);
    return storage.getItem(DICTIONARY_KEY) === null;
  } catch { return false; }
}
