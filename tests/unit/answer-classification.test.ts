import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../src/types/content';
import { evaluateExercise, summarize } from '../../src/engine/evaluate';
import { crossCheckExercise } from '../../src/services/content/validate';
import { recordAttempt, mistakeId } from '../../src/services/storage/progress';
import { defaultState } from '../../src/services/storage/schema';
import { migrate } from '../../src/services/storage/storage';
import { overallStats } from '../../src/services/storage/stats';
import { fillGaps, sentence } from './fixtures';

const baseFill = fillGaps as Extract<Exercise, { type: 'fill-gaps' }>;
const baseSentence = sentence as Extract<Exercise, { type: 'sentence-builder' }>;

const classificationGap: Extract<Exercise, { type: 'fill-gaps' }> = {
  ...baseFill,
  answerPolicy: { caseSensitive: false },
  items: [{
    id: 'i1',
    text: 'Ma elan {{g1}}.',
    gaps: [{ id: 'g1', answers: ['Tallinnas', 'Tallinna linnas'], classification: { knownIncorrect: ['Tallinn', 'Tallinna'] }, explanation: { et: 'Kus? Tallinnas.', ru: 'Где? В Таллине.' } }],
  }],
};

const classificationSentence: Extract<Exercise, { type: 'sentence-builder' }> = {
  ...baseSentence,
  items: [{
    ...baseSentence.items[0]!,
    classification: { knownIncorrect: ['eile ma käisin poes'] },
  }],
};

const taxonomy = { topics: new Set(['igapaevaelu']), grammar: new Set(['osastav', 'sonajarg']) };

describe('ENG-001: author-guided answer classification', () => {
  it('accepts canonical answer and explicitly accepted variant without guessing', () => {
    for (const word of ['Tallinnas', 'tallinna linnas', ' TALLINNAS ']) {
      expect(evaluateExercise(classificationGap, { 'i1:g1': word })[0]?.status).toBe('correct');
    }
  });

  it('separates known incorrect endings, unknown nonempty answers and blanks', () => {
    const status = (word: string | null) => evaluateExercise(classificationGap, { 'i1:g1': word })[0]?.status;
    expect(status('Tallinna')).toBe('incorrect');
    expect(status('tallinn')).toBe('incorrect');
    expect(status('Tallinnä')).toBe('unverified'); // diacritics are never stripped or inferred
    expect(status('Tartus')).toBe('unverified'); // may be grammatical but is not authorised
    expect(status(' ')).toBe('unanswered');
    const summary = summarize(evaluateExercise(classificationGap, { 'i1:g1': 'Tartus' }));
    expect(summary).toMatchObject({ correct: 0, incorrect: 0, unverified: 1, assessed: 0, percent: 0 });
  });

  it('keeps strict V2 training purpose despite an alternative word order', () => {
    const status = (word: string) => evaluateExercise(classificationSentence, { s1: word })[0]?.status;
    expect(status('eile käisin ma poes')).toBe('correct');
    expect(status('ma käisin eile poes')).toBe('correct');
    expect(status('eile ma käisin poes')).toBe('incorrect');
    expect(status('ma eile käisin poes')).toBe('unverified');
  });

  it('never promotes an unverified response to a mistake or overstates assessed percent', () => {
    const unanswered = evaluateExercise(classificationGap, { 'i1:g1': 'Tartus' });
    const state = recordAttempt(defaultState(), classificationGap, unanswered);
    expect(state.attempts[0]).toMatchObject({ total: 1, correct: 0, incorrect: 0, unverified: 1 });
    expect(state.mistakes).toEqual({});
    expect(overallStats(state.attempts)).toMatchObject({ answers: 0, correct: 0, percent: null });
    expect(migrate(state).attempts[0]).toMatchObject({ unverified: 1 });
    const legacy = evaluateExercise(fillGaps, { 'i1:g1': 'Tartu' });
    expect(legacy[0]?.status).toBe('incorrect');

    const wrong = recordAttempt(defaultState(), classificationGap, evaluateExercise(classificationGap, { 'i1:g1': 'Tallinn' }));
    const id = mistakeId(classificationGap.id, 'i1:g1');
    const after = recordAttempt(wrong, classificationGap, unanswered);
    expect(after.mistakes[id]).toEqual(wrong.mistakes[id]); // unknown answer cannot resolve a known mistake
  });

  it('rejects contradictory or duplicate author classifications', () => {
    expect(crossCheckExercise(classificationGap, taxonomy)).toEqual([]);
    const bad: Extract<Exercise, { type: 'fill-gaps' }> = {
      ...classificationGap,
      items: [{
        ...classificationGap.items[0]!,
        gaps: [{
          ...classificationGap.items[0]!.gaps[0]!,
          classification: { knownIncorrect: ['Tallinnas', 'tallinnas', 'Tallinn'] },
        }],
      }],
    };
    expect(crossCheckExercise(bad, taxonomy).join(' ')).toMatch(/overlaps accepted/);
    expect(crossCheckExercise(bad, taxonomy).join(' ')).toMatch(/duplicate known incorrect/);
  });
});
