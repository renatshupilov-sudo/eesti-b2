import type { Exercise } from '../../src/types/content';

const meta = {
  version: 1,
  title: { et: 'Test', ru: 'Тест' },
  instruction: { et: 'Tee', ru: 'Сделай' },
  topic: 'igapaevaelu',
  level: 'B1+' as const,
  grammar: ['osastav'],
  answerPolicy: { caseSensitive: false },
  source: { kind: 'original' as const, name: 'test' },
  license: { id: 'test' },
  review: { status: 'draft' as const },
};
const ex = (et: string) => ({ et, ru: et });

export const dragDrop: Exercise = {
  ...meta,
  id: 'dd-test',
  type: 'drag-drop',
  skill: 'grammatika',
  items: [
    { id: 'i1', text: 'Mul on kaks {{g1}}.', gaps: [{ id: 'g1', answers: ['venda'], explanation: ex('osastav') }] },
    { id: 'i2', text: 'Ostsin kolm {{g2}} ja natuke {{g3}}.', gaps: [
      { id: 'g2', answers: ['õuna'], explanation: ex('osastav') },
      { id: 'g3', answers: ['piima'], explanation: ex('osastav') },
    ] },
  ],
  distractors: ['vend', 'piim'],
};

export const fillGaps: Exercise = {
  ...meta,
  id: 'fill-test',
  type: 'fill-gaps',
  skill: 'grammatika',
  answerPolicy: { caseSensitive: true },
  items: [
    { id: 'i1', text: 'Ma elan {{g1}}.', gaps: [{ id: 'g1', answers: ['Tallinnas'], base: 'Tallinn', explanation: ex('s') }] },
    { id: 'i2', text: 'Sõidan {{g2}}.', gaps: [{ id: 'g2', answers: ['Narva', 'Narvasse'], base: 'Narva', explanation: ex('s') }] },
  ],
};

export const dropdown: Exercise = {
  ...meta,
  id: 'dropdown-test',
  type: 'dropdown',
  skill: 'grammatika',
  items: [{ id: 'i1', text: 'Ma ei näinud {{g1}}.', gaps: [{ id: 'g1', answers: ['seda filmi'], options: ['see film', 'seda filmi'], explanation: ex('e') }] }],
};

export const mc: Exercise = {
  ...meta,
  id: 'mc-test',
  type: 'multiple-choice',
  skill: 'lugemine',
  grammar: [],
  items: [
    { id: 'q1', prompt: 'Mis?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correct: 'b', explanation: ex('b') },
    { id: 'q2', prompt: 'Kes?', options: [{ id: 'a', text: 'C' }, { id: 'b', text: 'D' }], correct: 'a', explanation: ex('a') },
  ],
};

export const sentence: Exercise = {
  ...meta,
  id: 'sb-test',
  type: 'sentence-builder',
  skill: 'kirjutamine',
  grammar: ['sonajarg'],
  items: [
    { id: 's1', tokens: ['eile', 'käisin', 'ma', 'poes'], accepted: ['eile käisin ma poes', 'ma käisin eile poes'], punctuation: '.', explanation: ex('v2') },
    { id: 's2', tokens: ['kui', 'sajab', ',', 'jään', 'koju'], accepted: ['kui sajab , jään koju', 'jään koju , kui sajab'], punctuation: '.', explanation: ex('koma') },
  ],
};

export const matching: Exercise = {
  ...meta,
  id: 'match-test',
  type: 'matching',
  skill: 'sonavara',
  grammar: [],
  items: [{ id: 'm1', pairs: [
    { id: 'p1', left: 'palk', right: 'зарплата', explanation: ex('p') },
    { id: 'p2', left: 'puhkus', right: 'отпуск', explanation: ex('p') },
  ] }],
};
