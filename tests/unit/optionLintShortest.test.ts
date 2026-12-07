import { describe, expect, it } from 'vitest';
import { lintOptions } from '../../src/services/content/optionLint';
import type { ExerciseOf } from '../../src/types/content';

function exercise(rows: [string, string, string][]): ExerciseOf<'multiple-choice'> {
  return {
    id: 'lint-shortest', version: 1, type: 'multiple-choice',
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
}
const shortestWarnings = (rows: [string, string, string][]) =>
  lintOptions(exercise(rows)).warnings.filter(w => w.includes('strictly shortest'));

describe('LINT-002 shortest MC keys', () => {
  it('warns at exactly half, and above half', () => {
    expect(shortestWarnings([['a','bb','ccc'], ['dddd','e','ffffff']]))
      .toEqual(['correct option is strictly shortest in 1/2 questions (>=50%)']);
    expect(shortestWarnings([['a','bb','ccc'], ['d','ee','fff'], ['ggg','h','iiii']]))
      .toEqual(['correct option is strictly shortest in 2/3 questions (>=50%)']);
  });
  it('does not warn below half or for normalized equal lengths', () => {
    expect(shortestWarnings([['a','bb','ccc'], ['dddd','e','ffffff'], ['ggg','h','iiii']])).toEqual([]);
    expect(shortestWarnings([['  o\u0303   a  ','õ b','cccc']])).toEqual([]);
    expect(shortestWarnings([['😀','õ','abcd']])).toEqual([]);
    expect(shortestWarnings([])).toEqual([]);
  });
  it('retains the longest-key rule independently', () => {
    expect(lintOptions(exercise([['longest','a','bb'], ['c','dddd','eeeee']])).warnings)
      .toEqual(expect.arrayContaining([
        'correct option is strictly longest in 1/2 questions (>=50%)',
        'correct option is strictly shortest in 1/2 questions (>=50%)',
      ]));
  });
});
