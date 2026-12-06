import { describe, expect, it } from 'vitest';
import { parseGapText, gapIdsInText } from '../../src/engine/gapText';
import { formatSentence, isAccepted, joinTokens, normalizeAnswer, sentenceKey } from '../../src/engine/normalize';
import { evaluateExercise, summarize } from '../../src/engine/evaluate';
import { shuffle } from '../../src/utils/shuffle';
import { dragDrop, dropdown, fillGaps, matching, mc, sentence } from './fixtures';

describe('gap text', () => {
  it('splits text and gaps in order', () => {
    expect(parseGapText('Mul on {{g1}} ja {{g2}}.')).toEqual([
      { kind: 'text', value: 'Mul on ' },
      { kind: 'gap', id: 'g1' },
      { kind: 'text', value: ' ja ' },
      { kind: 'gap', id: 'g2' },
      { kind: 'text', value: '.' },
    ]);
    expect(gapIdsInText('{{a}}{{b}}')).toEqual(['a', 'b']);
  });
});

describe('normalisation', () => {
  it('forgives whitespace and (optionally) case, but not endings or diacritics', () => {
    expect(normalizeAnswer('  Venda  ', { caseSensitive: false })).toBe('venda');
    expect(isAccepted('seda   filmi', ['seda filmi'], { caseSensitive: false })).toBe(true);
    expect(isAccepted('vend', ['venda'], { caseSensitive: false })).toBe(false);
    expect(isAccepted('ouna', ['õuna'], { caseSensitive: false })).toBe(false);
    expect(isAccepted('tallinnas', ['Tallinnas'], { caseSensitive: true })).toBe(false);
    expect(isAccepted('', ['x'], { caseSensitive: false })).toBe(false);
  });
  it('treats decomposed õ (o + combining tilde) as õ', () => {
    expect(isAccepted('õuna', ['õuna'], { caseSensitive: false })).toBe(true);
  });
  it('joins tokens with punctuation attached', () => {
    expect(joinTokens(['ma', 'ei', 'tulnud', ',', 'sest'])).toBe('ma ei tulnud, sest');
    expect(sentenceKey('Kui sajab , jään koju')).toBe(sentenceKey('kui sajab, jään koju'));
    expect(formatSentence(['kas', 'sa', 'tuled'], '?')).toBe('Kas sa tuled?');
  });
});

describe('evaluateExercise', () => {
  it('drag-drop: counts correct, incorrect and unanswered', () => {
    const r = evaluateExercise(dragDrop, { 'i1:g1': 'venda', 'i2:g2': 'vend' });
    expect(r.map((x) => x.status)).toEqual(['correct', 'incorrect', 'unanswered']);
    expect(summarize(r)).toEqual({ total: 3, correct: 1, incorrect: 1, unanswered: 1, unverified: 0, assessed: 3, percent: 33 });
  });

  it('fill-gaps: accepts listed alternatives and respects case policy', () => {
    const r = evaluateExercise(fillGaps, { 'i1:g1': 'Tallinnas', 'i2:g2': 'Narvasse' });
    expect(r.every((x) => x.status === 'correct')).toBe(true);
    const lower = evaluateExercise(fillGaps, { 'i1:g1': 'tallinnas', 'i2:g2': 'Narva' });
    expect(lower.map((x) => x.status)).toEqual(['incorrect', 'correct']);
  });

  it('dropdown', () => {
    expect(evaluateExercise(dropdown, { 'i1:g1': 'see film' })[0]?.status).toBe('incorrect');
    expect(evaluateExercise(dropdown, { 'i1:g1': 'seda filmi' })[0]?.status).toBe('correct');
  });

  it('multiple-choice reports option texts', () => {
    const r = evaluateExercise(mc, { q1: 'a', q2: 'a' });
    expect(r[0]).toMatchObject({ status: 'incorrect', given: 'A', expected: ['B'] });
    expect(r[1]?.status).toBe('correct');
  });

  it('sentence-builder accepts every listed word order, not just one', () => {
    const r = evaluateExercise(sentence, { s1: 'ma käisin eile poes', s2: 'jään koju, kui sajab' });
    expect(r.map((x) => x.status)).toEqual(['correct', 'correct']);
    const wrong = evaluateExercise(sentence, { s1: 'eile ma käisin poes', s2: 'kui sajab jään koju ,' });
    expect(wrong.map((x) => x.status)).toEqual(['incorrect', 'incorrect']);
  });

  it('matching', () => {
    const r = evaluateExercise(matching, { 'm1:p1': 'p2', 'm1:p2': 'p2' });
    expect(r.map((x) => x.status)).toEqual(['incorrect', 'correct']);
    expect(r[0]).toMatchObject({ given: 'отпуск', expected: ['зарплата'] });
  });

  it('empty exercise summary is 0%', () => {
    expect(summarize([]).percent).toBe(0);
  });
});

describe('shuffle', () => {
  it('is a deterministic permutation', () => {
    const a = shuffle([1, 2, 3, 4, 5, 6], 42);
    expect(a).toEqual(shuffle([1, 2, 3, 4, 5, 6], 42));
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
