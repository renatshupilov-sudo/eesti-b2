import { describe, expect, it } from 'vitest';
import { loadState, migrate, saveState, MAX_ATTEMPTS } from '../../src/services/storage/storage';
import { defaultState, STORAGE_KEY, STORAGE_SCHEMA_VERSION } from '../../src/services/storage/schema';
import { recordAttempt, resetProgress, isResolved, mistakeId } from '../../src/services/storage/progress';
import { overallStats, problemCategories, statsBySkill } from '../../src/services/storage/stats';
import { evaluateExercise } from '../../src/engine/evaluate';
import { dragDrop } from './fixtures';

describe('storage', () => {
  it('round-trips through localStorage', () => {
    const s = { ...defaultState('ru'), settings: { lang: 'ru' as const, theme: 'dark' as const } };
    expect(saveState(s)).toBe(true);
    expect(loadState()).toEqual(s);
  });

  it('recovers from corrupt, foreign or future data', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadState().attempts).toEqual([]);
    expect(migrate({ schemaVersion: STORAGE_SCHEMA_VERSION + 1, attempts: [1] }).attempts).toEqual([]);
    expect(migrate('x').schemaVersion).toBe(STORAGE_SCHEMA_VERSION);
    expect(migrate({ schemaVersion: 1, settings: { lang: 'de', theme: 'pink' } }).settings).toEqual({ lang: 'et', theme: 'system' });
  });

  const goodAttempt = {
    exerciseId: 'dd-test', exerciseVersion: 1, exerciseType: 'drag-drop', skill: 'grammatika', grammar: ['osastav'],
    topic: 'igapaevaelu', date: '2026-12-05T10:00:00.000Z', total: 3, correct: 1, incorrect: 1, unanswered: 1,
  };

  it('bounds history size', () => {
    const attempts = Array.from({ length: MAX_ATTEMPTS + 50 }, () => goodAttempt);
    expect(migrate({ schemaVersion: 1, attempts }).attempts).toHaveLength(MAX_ATTEMPTS);
  });

  it('drops malformed records one by one and keeps the valid ones', () => {
    const s = recordAttempt(defaultState(), dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'vend' }));
    const good = Object.values(s.mistakes)[0]!;
    const migrated = migrate({
      schemaVersion: 1,
      attempts: [
        goodAttempt,
        {},
        { ...goodAttempt, date: 'yesterday' },
        { ...goodAttempt, total: 99 },
        { ...goodAttempt, skill: 'rääkimine' },
        { ...goodAttempt, correct: -1, unanswered: 3 },
        'x',
        null,
      ],
      mistakes: {
        [good.id]: good,
        broken: { ...good, id: 'broken', lastWrongAt: 'not a date' },
        mismatched: { ...good },
        bad: 42,
      },
    });
    expect(migrated.attempts).toEqual([{ ...goodAttempt, firstAttempt: true }]);
    expect(Object.keys(migrated.mistakes)).toEqual([good.id]);
  });

  it('accepts mistake records from v0.1.0 without exerciseVersion', () => {
    const s = recordAttempt(defaultState(), dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'vend' }));
    const { exerciseVersion: _drop, ...old } = Object.values(s.mistakes)[0]!;
    expect(Object.keys(migrate({ schemaVersion: 1, mistakes: { [old.id]: old } }).mistakes)).toEqual([old.id]);
  });

  it('returns false instead of throwing when storage is full', () => {
    const broken = { setItem: () => { throw new Error('QuotaExceeded'); } } as unknown as Storage;
    expect(saveState(defaultState(), broken)).toBe(false);
  });
});

describe('progress and Minu vead', () => {
  const t0 = new Date('2026-12-01T10:00:00Z');
  const t1 = new Date('2026-12-02T10:00:00Z');

  it('records wrong answers with the required fields, then marks them resolved', () => {
    let s = defaultState();
    s = recordAttempt(s, dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'vend', 'i2:g2': 'õuna' }), t0);
    expect(s.attempts).toHaveLength(1);
    const id = mistakeId('dd-test', 'i1:g1');
    expect(s.mistakes[id]).toMatchObject({
      exerciseId: 'dd-test',
      exerciseType: 'drag-drop',
      given: 'vend',
      expected: ['venda'],
      grammar: ['osastav'],
      topic: 'igapaevaelu',
      firstWrongAt: t0.toISOString(),
      attempts: 1,
      wrongCount: 1,
      lastResult: 'incorrect',
    });
    // unanswered and correct-from-the-start slots are not mistakes
    expect(Object.keys(s.mistakes)).toEqual([id]);

    s = recordAttempt(s, dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'venda' }), t1);
    expect(s.mistakes[id]).toMatchObject({ attempts: 2, wrongCount: 1, lastResult: 'correct', firstWrongAt: t0.toISOString() });
    expect(isResolved(s.mistakes[id]!)).toBe(true);
  });

  it('computes statistics from real attempts only', () => {
    let s = defaultState();
    expect(overallStats(s.attempts).percent).toBeNull();
    s = recordAttempt(s, dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'venda', 'i2:g2': 'õuna', 'i2:g3': 'piim' }), t0);
    expect(overallStats(s.attempts)).toMatchObject({ attempts: 1, answers: 3, correct: 2, percent: 67 });
    expect(statsBySkill(s.attempts).get('grammatika')?.correct).toBe(2);
    expect(problemCategories(Object.values(s.mistakes))).toEqual([{ id: 'osastav', open: 1 }]);
    expect(resetProgress(s)).toMatchObject({ attempts: [], mistakes: {} });
  });
});

describe('mistakes and exercise versions', () => {
  it('stores the exercise version and flags mistakes from older versions', async () => {
    const { isOutdated } = await import('../../src/services/storage/progress');
    let s = defaultState();
    s = recordAttempt(s, dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'vend' }));
    const m = s.mistakes[mistakeId('dd-test', 'i1:g1')]!;
    expect(m.exerciseVersion).toBe(1);
    expect(isOutdated(m, 1)).toBe(false);
    expect(isOutdated(m, 2)).toBe(true);
    // a v0.1.0 record without a version counts as outdated once the exercise exists
    expect(isOutdated({ ...m, exerciseVersion: undefined }, 1)).toBe(true);
    // re-checking with a new version updates version and expected answer
    const v2 = { ...dragDrop, version: 2 };
    s = recordAttempt(s, v2, evaluateExercise(v2, { 'i1:g1': 'venda' }));
    expect(s.mistakes[mistakeId('dd-test', 'i1:g1')]).toMatchObject({ exerciseVersion: 2, lastResult: 'correct' });
  });
});

describe('dates', () => {
  it('formats corrupted dates without throwing', async () => {
    const { formatDate } = await import('../../src/utils/date');
    expect(formatDate('not a date', 'et')).toBe('—');
    expect(formatDate('2026-12-05T10:00:00Z', 'ru')).not.toBe('—');
  });
});
