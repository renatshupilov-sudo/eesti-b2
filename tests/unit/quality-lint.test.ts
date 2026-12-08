import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '../../src/types/content';
import { infinitiveAfterTahendama, lintQuality } from '../../src/services/content/qualityLint';

const base = {
  id: 'q-test', version: 1, skill: 'sonavara', level: 'B2', topic: 'keeleope',
  title: { et: 'Test', ru: 'Тест' }, instruction: { et: 'Test', ru: 'Тест' },
  grammar: [], source: { kind: 'original', name: 'test' }, license: { id: 'test' }, review: { status: 'draft' },
};
const expl = (et: string) => ({ et, ru: 'Объяснение' });
const gap = (id: string, text: string, answer: string, options: string[], et = 'Selgitus.', grammar?: string[]) =>
  ({ id, text, ...(grammar ? { grammar } : {}), gaps: [{ id: 'g1', answers: [answer], options, explanation: expl(et) }] });

describe('QUALITY-001 heuristic lint', () => {
  it('Q1 flags „tähendab + infinitive“ but not -mine forms or „tähendab, et“', () => {
    expect(infinitiveAfterTahendama('Kohandama tähendab midagi sobivaks muutma.')).toBe('tähendab midagi sobivaks muutma');
    expect(infinitiveAfterTahendama('Kohandama tähendab millegi sobivaks muutmist.')).toBeNull();
    expect(infinitiveAfterTahendama('Lahtine tähendab, et kuupäeva ei ole veel otsustatud.')).toBeNull();
    expect(infinitiveAfterTahendama('Ajavaru tähendab seda aega, mis jääb üle.')).toBeNull();
  });
  it('Q2/Q3 flag key or distractor stems in vocabulary item text', () => {
    const ex = exerciseSchema.parse({ ...base, type: 'dropdown', items: [
      gap('i1', 'Söökla uurib, mitu inimest on lõuna tellinud, ja lähtub registreeritud {{g1}}.', 'tellimustest', ['tellimustest', 'kaebustest', 'retseptidest']),
      gap('i2', 'Talgud olid ühekordsed, kuid tegevus pidi olema {{g1}}.', 'jätkusuutlik', ['jätkusuutlik', 'ühekordne', 'kasumlik']),
    ] });
    const w = lintQuality(ex);
    expect(w.some((m) => m.startsWith('Q2 i1/g1'))).toBe(true);
    expect(w.some((m) => m.startsWith('Q3 i2/g1') && m.includes('ühekordne'))).toBe(true);
  });
  it('Q6 flags „pusiuhendid“ on every item of a vocabulary set', () => {
    const items = Array.from({ length: 8 }, (_, i) => gap('i' + (i + 1), 'Lause {{g1}}.', 'aaa' + i, ['aaa' + i, 'bbb' + i], 'Selgitus.', ['pusiuhendid']));
    const ex = exerciseSchema.parse({ ...base, type: 'dropdown', items });
    expect(lintQuality(ex).some((m) => m.startsWith('Q6'))).toBe(true);
  });
  it('Q4 flags a correct MC option copied from the passage', () => {
    const ex = exerciseSchema.parse({ ...base, skill: 'lugemine', type: 'multiple-choice',
      passage: { title: 'T', paragraphs: ['Linna hinnangul kahjustab sool jalgrattaid ja haljastust väga palju.'] },
      items: [{ id: 'q1', prompt: 'Miks?', correct: 'a', explanation: expl('Selgitus.'), options: [
        { id: 'a', text: 'Sest linna hinnangul kahjustab sool jalgrattaid.' }, { id: 'b', text: 'Sest see on kallis.' }] }] });
    expect(lintQuality(ex).some((m) => m.startsWith('Q4 q1'))).toBe(true);
  });
});
