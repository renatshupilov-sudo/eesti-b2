import { describe, expect, it } from 'vitest';
import { defaultState, STORAGE_KEY, type AttemptRecord } from '../../src/services/storage/schema';
import { loadState, migrate, saveState, MAX_ATTEMPTS } from '../../src/services/storage/storage';
import { attemptAccuracy } from '../../src/services/storage/stats';
import { recordAttempt, resetProgress } from '../../src/services/storage/progress';
import { weakCategories } from '../../src/services/storage/training';
import { evaluateExercise } from '../../src/engine/evaluate';
import { dragDrop } from './fixtures';

const a = (correct: number, date: string): AttemptRecord => ({
  exerciseId: dragDrop.id, exerciseVersion: 1, exerciseType: 'drag-drop', skill: 'grammatika',
  grammar: ['osastav'], topic: 'igapaevaelu', date, total: 10, correct, incorrect: 10 - correct, unanswered: 0,
});
const first = a(4, '2026-12-01T10:00:00Z');
const retry = a(10, '2026-12-02T10:00:00Z');

describe('STAT-001', () => {
  it('keeps 40% first accuracy despite five perfect repeats and uses first accuracy for weak topics', () => {
    const rows = [first, ...Array.from({ length: 5 }, () => retry)];
    expect(attemptAccuracy(rows).first.percent).toBe(40);
    expect(attemptAccuracy(rows).repeats.percent).toBe(100);
    expect(weakCategories(rows, [])).toContain('osastav');
  });
  it('migrates legacy records with unchanged scores, settings, and dates; migration is idempotent', () => {
    const old = { ...defaultState('ru'), schemaVersion: 1, attempts: [first, retry] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
    const s = loadState();
    expect(s.settings).toEqual(old.settings);
    expect(s.attempts.map(({ firstAttempt, ...row }) => row)).toEqual(old.attempts);
    expect(s.attempts.map(row => row.firstAttempt)).toEqual([true, false]);
    expect(s.firstAttempts).toEqual([{ ...first, firstAttempt: true }]);
    expect(saveState(s)).toBe(true);
    expect(loadState()).toEqual(s);
  });
  it('keeps original accuracy after bounded recent history is full', () => {
    let s = migrate({ ...defaultState(), attempts: [first, ...Array.from({ length: MAX_ATTEMPTS }, () => retry)] });
    expect(s.attempts).toHaveLength(MAX_ATTEMPTS);
    expect(s.attempts.every(row => row.firstAttempt === false)).toBe(true);
    s = recordAttempt(s, dragDrop, evaluateExercise(dragDrop, {}));
    expect(s.attempts.at(-1)?.firstAttempt).toBe(false);
    expect(attemptAccuracy(s.attempts, s.firstAttempts).first.percent).toBe(40);
    expect(migrate(s).firstAttempts).toEqual(s.firstAttempts);
    expect(resetProgress(s).firstAttempts).toEqual([]);
  });
  it('does not reclassify a content revision as unseen, or an unverified answer as incorrect', () => {
    const s = migrate({ ...defaultState(), attempts: [first, { ...retry, exerciseVersion: 2 }] });
    expect(attemptAccuracy(s.attempts, s.firstAttempts).first.percent).toBe(40);
    const unknown = { ...first, correct: 0, incorrect: 0, unverified: 10 };
    expect(attemptAccuracy([unknown, retry]).first.percent).toBeNull();
  });
});
