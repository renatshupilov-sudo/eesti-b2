import type { DelayedChecks } from './delayedChecks';
import type { ExerciseType, Lang, Skill } from '../../types/content';

/**
 * Everything the app stores locally. Bump STORAGE_SCHEMA_VERSION and add a
 * step to `migrate()` whenever this shape changes. The same shape is meant to
 * be uploaded to a server database later (see docs/PROJECT_SPEC.md).
 */
export const STORAGE_KEY = 'eesti-b2:state';
export const STORAGE_SCHEMA_VERSION = 3;

/** Canonical key of a mistake record. */
export const mistakeId = (exerciseId: string, slotKey: string) => `${exerciseId}::${slotKey}`;

export type ThemePreference = 'light' | 'dark' | 'system';

export interface Settings {
  lang: Lang;
  theme: ThemePreference;
}

export interface TopicScore {
  grammar: string;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  unverified: number;
}

/** One completed check of an exercise. */
export interface AttemptRecord {
  exerciseId: string;
  exerciseVersion: number;
  exerciseType: ExerciseType;
  skill: Skill;
  grammar: string[];
  topic: string;
  /** ISO timestamp */
  date: string;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** Optional for backward compatibility with older LocalStorage attempts. */
  unverified?: number;
  /** False persists even after the first record rolls out of bounded history. */
  firstAttempt?: boolean;
  /** Snapshot of actual per-topic slot totals; absent in legacy records. */
  topicScores?: TopicScore[];
}

/** A wrong answer, aggregated per exercise slot. */
export interface MistakeRecord {
  /** `${exerciseId}::${slotKey}` */
  id: string;
  exerciseId: string;
  exerciseType: ExerciseType;
  /**
   * Version of the exercise when the mistake was last recorded. Optional because
   * records written by v0.1.0 lack it (no schema bump needed: absent = unknown).
   */
  exerciseVersion?: number;
  skill: Skill;
  slotKey: string;
  context: string;
  /** Most recent wrong answer. */
  given: string;
  expected: string[];
  grammar: string[];
  topic: string;
  firstWrongAt: string;
  lastWrongAt: string;
  /** How many times this slot was checked after the first mistake (including it). */
  attempts: number;
  wrongCount: number;
  /** Result of the most recent check of this slot. */
  lastResult: 'correct' | 'incorrect' | 'unanswered';
  lastCheckedAt: string;
}

export interface StoredState {
  schemaVersion: number;
  settings: Settings;
  attempts: AttemptRecord[];
  mistakes: Record<string, MistakeRecord>;
  /** First checks retained independently of the bounded recent history. */
  firstAttempts?: AttemptRecord[];
  delayedChecks?: DelayedChecks;
}

export function defaultState(lang: Lang = 'et'): StoredState {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    settings: { lang, theme: 'system' },
    attempts: [],
    mistakes: {},
  };
}
