import type { StorageSource } from './storage';

/** Writing drafts live apart from progress state so a large text can never break it. */
export const WRITING_KEY = 'eesti-b2:writing:v1';
export interface WritingDraft {
  text: string;
  /** Ids of task points and criteria the learner ticked in the self-check. */
  checked: string[];
  updatedAt: string;
}
export type DraftMap = Record<string, WritingDraft>;
export type DraftsResult = { drafts: DraftMap; status: 'ok' | 'unavailable' | 'protected' };

const defaultStorage = () => globalThis.localStorage;
const resolve = (source: StorageSource) => (typeof source === 'function' ? source() : source);

function isDraft(v: unknown): v is WritingDraft {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return typeof d.text === 'string' && Array.isArray(d.checked) && d.checked.every((c) => typeof c === 'string') && typeof d.updatedAt === 'string';
}

export function loadDrafts(source: StorageSource = defaultStorage): DraftsResult {
  try {
    const storage = resolve(source);
    if (!storage) return { drafts: {}, status: 'unavailable' };
    const raw = storage.getItem(WRITING_KEY);
    if (raw === null) return { drafts: {}, status: 'ok' };
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return { drafts: {}, status: 'protected' };
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return { drafts: {}, status: 'protected' };
    const drafts: DraftMap = Object.create(null);
    for (const [id, d] of Object.entries(value)) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || !isDraft(d)) return { drafts: {}, status: 'protected' };
      drafts[id] = { text: d.text, checked: [...new Set(d.checked)], updatedAt: d.updatedAt };
    }
    return { drafts, status: 'ok' };
  } catch {
    return { drafts: {}, status: 'unavailable' };
  }
}

/** Saves one draft. Refuses (false) when stored data is unreadable, so it is never overwritten silently. */
export function saveDraft(id: string, draft: Omit<WritingDraft, 'updatedAt'>, source: StorageSource = defaultStorage, now = new Date()): boolean {
  try {
    const storage = resolve(source);
    if (!storage) return false;
    const current = loadDrafts(storage);
    if (current.status !== 'ok') return false;
    const next = { ...current.drafts, [id]: { text: draft.text, checked: [...new Set(draft.checked)], updatedAt: now.toISOString() } };
    storage.setItem(WRITING_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function deleteDraft(id: string, source: StorageSource = defaultStorage): boolean {
  try {
    const storage = resolve(source);
    if (!storage) return false;
    const current = loadDrafts(storage);
    if (current.status !== 'ok') return false;
    const next = { ...current.drafts };
    delete next[id];
    storage.setItem(WRITING_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** Explicit user-confirmed reset, including unreadable data. */
export function clearDrafts(source: StorageSource = defaultStorage): boolean {
  try {
    const storage = resolve(source);
    if (!storage) return false;
    storage.removeItem(WRITING_KEY);
    return storage.getItem(WRITING_KEY) === null;
  } catch {
    return false;
  }
}
