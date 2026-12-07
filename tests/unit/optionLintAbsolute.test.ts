import { describe, expect, it } from 'vitest';
import { lintOptions } from '../../src/services/content/optionLint';
import type { ExerciseOf } from '../../src/types/content';

function warnings(rows: [string, string, string][]) {
  const ex: ExerciseOf<'multiple-choice'> = {
    id: 'lint-absolute', version: 1, type: 'multiple-choice',
    title: { et: 'Test', ru: 'Test' }, instruction: { et: 'Test', ru: 'Test' },
    skill: 'lugemine', topic: 'igapaevaelu', level: 'B2', grammar: [],
    answerPolicy: { caseSensitive: false },
    source: { kind: 'original', name: 'Test' }, license: { id: 'Test' },
    review: { status: 'draft' },
    items: rows.map(([a, b, c], i) => ({
      id: 'q' + i, prompt: 'Test', correct: 'a',
      options: [{ id: 'a', text: a }, { id: 'b', text: b }, { id: 'c', text: c }],
      explanation: { et: 'Test', ru: 'Test' },
    })),
  };
  return lintOptions(ex).warnings.filter(w => w.includes('LINT-003'));
}

describe('LINT-003 absolute markers', () => {
  it('warns at three marked distractors, not two; counts options, not words', () => {
    expect(warnings([['jah','kõik alati','ainult'], ['ei','muu','teine']])).toEqual([]);
    expect(warnings([['jah','kõik alati','ainult'], ['ei','muu','üksnes']]))
      .toEqual(['absolute markers in distractors 3/4 versus correct options 0/2 (LINT-003)']);
  });
  it('uses complete Unicode words, normalized case and phrase whitespace', () => {
    expect(warnings([['jah','igav','kõikuma'], ['ei','õiga','ainusus']])).toEqual([]);
    expect(warnings([['jah','KÕIGILE!','IGAST'], ['ei','MITTE   KUNAGI','muu']])).toHaveLength(1);
    expect(warnings([['jah','(KÕIGIS)','IGAL'], ['ei','kõigist','muu']])).toHaveLength(1);
  });
  it('compares proportions of marked keys and distractors', () => {
    expect(warnings([['kõik','alati','ainult'], ['jah','iga','muu']])).toHaveLength(1);
    expect(warnings([['kõik','alati','ainult'], ['iga','ainus','muu']])).toEqual([]);
    expect(warnings([['kõik','alati','ainult'], ['iga','ainus','muu'], ['jah','muu2','muu3']])).toEqual([]);
  });
});
