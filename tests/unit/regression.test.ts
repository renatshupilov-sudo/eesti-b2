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
    if ('statements' in item) return item.statements.map((s) => s.explanation);
    if ('paragraphs' in item) return item.paragraphs.map((p) => p.explanation);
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

  // Audit of PR #1: the exercise is titled "verb teisel kohal", so V3 orders must stay wrong.
  it('does not accept V3 orders in the V2 exercise', () => {
    const ex = getExercise('sonajarg-v2') as Exercise;
    const r = evaluateExercise(ex, { s1: 'eile ma käisin poes', s2: 'homme me läheme kinno', s3: 'mul on palju tööd täna' });
    expect(r.slice(0, 3).map((x) => x.status)).toEqual(['incorrect', 'incorrect', 'incorrect']);
  });

  it('shows correct sentences capitalised, with punctuation and proper-noun case', () => {
    const ex = getExercise('sonajarg-v2') as Exercise;
    const s4 = evaluateExercise(ex, { s4: 'kas sa oled käinud Saaremaal' })[3];
    expect(s4?.status).toBe('correct');
    expect(s4?.expected[0]).toBe('Kas sa oled Saaremaal käinud?');
    expect(s4?.given).toBe('Kas sa oled käinud Saaremaal?');
    const comma = evaluateExercise(getExercise('korvallaused-koma') as Exercise, {})[0];
    expect(comma?.expected[0]).toBe('Ma ei tulnud tööle, sest olin haige.');
  });

  it('subordinate clause: et-clause accepts the natural verb-final order', () => {
    const ex = getExercise('korvallaused-koma') as Exercise;
    expect(evaluateExercise(ex, { s3: 'ta ütles, et ta homme tuleb' })[2]?.status).toBe('correct');
    expect(evaluateExercise(ex, { s3: 'ta ütles, et homme ta tuleb' })[2]?.status).toBe('incorrect');
  });

  it('known content errors from the audit stay fixed', () => {
    const json = JSON.stringify(exercises);
    expect(json).not.toContain('hakkasin harjutama juba praegu');
    expect(json).not.toContain('töövõtja ehk töötaja');
    expect(json).not.toContain('kodu- ja kontoritööd');
  });
});
