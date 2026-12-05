/**
 * Regression tests added during the audit of PR #1 (ChatGPT corrections, v0.1.1).
 * They pin content facts that were wrong once, so they cannot silently return.
 */
import { describe, expect, it } from 'vitest';
import { exercises, getExercise, isPublished } from '../../src/services/content';
import { evaluateExercise } from '../../src/engine/evaluate';
import type { Exercise, Localized } from '../../src/types/content';

const CYRILLIC = /[А-Яа-яЁё]/;

function allExplanations(ex: Exercise): Localized[] {
  return ex.items.flatMap((item) => {
    if ('gaps' in item) return item.gaps.map((g) => g.explanation);
    if ('pairs' in item) return item.pairs.map((p) => p.explanation);
    return [item.explanation];
  });
}

describe('content regressions', () => {
  it('da-infinitive of jooksma is "joosta" (v1 had the misspelling "jooksta")', () => {
    const ex = getExercise('ma-ja-da-tegevusnimi');
    const json = JSON.stringify(ex);
    expect(json).toContain('joosta');
    expect(json).not.toContain('jooksta');
  });

  it('every explanation exists in both languages and RU is really Russian, ET is not', () => {
    for (const ex of exercises) {
      for (const e of allExplanations(ex)) {
        expect(e.ru, ex.id).toMatch(CYRILLIC);
        expect(e.et, ex.id).not.toMatch(CYRILLIC);
        expect(e.et.trim(), ex.id).not.toBe(e.ru.trim());
      }
    }
  });

  it('drafts and rejected material are not published', () => {
    const base = getExercise('kohakaanded') as Exercise;
    expect(isPublished({ ...base, review: { status: 'draft' } })).toBe(false);
    expect(isPublished({ ...base, review: { status: 'rejected' } })).toBe(false);
    expect(isPublished({ ...base, review: { status: 'validated' } })).toBe(true);
    expect(exercises.every(isPublished)).toBe(true);
  });

  it('neutral V2 orders stay accepted in the word-order exercise', () => {
    const ex = getExercise('sonajarg-v2') as Exercise;
    const r = evaluateExercise(ex, { s1: 'eile käisin ma poes', s2: 'homme läheme me kinno', s3: 'täna on mul palju tööd' });
    expect(r.slice(0, 3).map((x) => x.status)).toEqual(['correct', 'correct', 'correct']);
  });

  // Owner decision pending (audit of PR #1): the exercise is titled "verb teisel kohal",
  // but PR #1 accepts V3 orders. Enable this test once the decision is applied.
  it.todo('does not accept V3 orders "eile ma käisin poes" / "homme me läheme kinno" in the V2 exercise');
});
