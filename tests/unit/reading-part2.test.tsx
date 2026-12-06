import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { getExercise } from '../../src/services/content';
import { crossCheckExercise } from '../../src/services/content/validate';
import { evaluateExercise, gapContext, trueFalseLabel } from '../../src/engine/evaluate';
import { defaultState } from '../../src/services/storage/schema';
import type { Exercise, ExerciseOf } from '../../src/types/content';

const tax = { topics: new Set(['keskkond', 'riik-ja-uhiskond']), grammar: new Set<string>() };
const tf = getExercise('sorteeriv-korteriuhistu-oige-vale') as ExerciseOf<'true-false'>;
const sb = getExercise('vabatahtlik-too-laused-lunkadesse') as ExerciseOf<'sentence-bank'>;

describe('v0.3 reading part 2: engine', () => {
  it('true-false: compares "true"/"false" and shows õige/vale', () => {
    expect([trueFalseLabel(true), trueFalseLabel(false)]).toEqual(['õige', 'vale']);
    const r = evaluateExercise(tf, { 'i1:s1': 'false', 'i1:s2': 'false' });
    expect(r.find((x) => x.key === 'i1:s1')).toMatchObject({ status: 'correct', given: 'vale', expected: ['vale'] });
    expect(r.find((x) => x.key === 'i1:s2')).toMatchObject({ status: 'incorrect', given: 'vale', expected: ['õige'] });
    expect(r.find((x) => x.key === 'i1:s3')?.status).toBe('unanswered');
  });

  it('sentence-bank: answer is a sentence id; display shows letter and excerpt; context shows the gap', () => {
    const item = sb.items[0]!;
    const g1 = item.gaps[0]!;
    const wrong = item.sentences.find((s) => s.id !== g1.answer)!;
    const r = evaluateExercise(sb, { [`t1:${g1.id}`]: wrong.id, 't1:g2': item.gaps[1]!.answer });
    expect(r.find((x) => x.key === 't1:g1')?.status).toBe('incorrect');
    expect(r.find((x) => x.key === 't1:g2')?.status).toBe('correct');
    expect(r.find((x) => x.key === 't1:g1')?.expected[0]).toMatch(/^[A-I]: /);
    expect(gapContext(['Üks. {{a}} Kaks {{b}}.'], 'a')).toBe('Üks. ___ Kaks ….');
  });
});

describe('v0.3 reading part 2: validation', () => {
  const item = sb.items[0]!;
  const errsOf = (patch: Partial<typeof item>) => crossCheckExercise({ ...sb, items: [{ ...item, ...patch }] } as Exercise, tax);

  it('sentence-bank needs an extra sentence, existing unique answers and matching markers', () => {
    expect(errsOf({ sentences: item.sentences.filter((s) => item.gaps.some((g) => g.answer === s.id)) }).join()).toContain('extra sentence');
    expect(errsOf({ gaps: [{ ...item.gaps[0]!, answer: 'nope' }, ...item.gaps.slice(1)] }).join()).toContain('is not in the bank');
    expect(errsOf({ gaps: [{ ...item.gaps[0]!, answer: item.gaps[1]!.answer }, ...item.gaps.slice(1)] }).join()).toContain('more than one gap');
    expect(errsOf({ paragraphs: [...item.paragraphs, 'Lisa {{g99}}.'] }).join()).toContain('{{g99}} has no gap');
  });

  it('sentence-bank rejects a bank listed in gap order', () => {
    const ordered = item.gaps.map((g) => item.sentences.find((s) => s.id === g.answer)!);
    const extra = item.sentences.filter((s) => !ordered.includes(s));
    expect(errsOf({ sentences: [...ordered, ...extra] }).join()).toContain('gap order');
  });

  it('true-false rejects a set where every answer is the same', () => {
    const t = tf.items[0]!;
    const all = { ...tf, items: [{ ...t, statements: t.statements.map((s) => ({ ...s, answer: true })) }] } as Exercise;
    expect(crossCheckExercise(all, tax).join()).toContain('same answer');
  });
});

describe('v0.3 reading part 2: UI', () => {
  const mount = (ex: Exercise) =>
    render(
      <AppStateProvider initial={defaultState()}>
        <ExercisePlayer exercise={ex} initialSeed={3} />
      </AppStateProvider>,
    );

  it('true-false: two radios per statement; check marks right and wrong', () => {
    mount(tf);
    fireEvent.click(screen.getByTestId('tf-i1:s1-false'));
    fireEvent.click(screen.getByTestId('tf-i1:s2-false'));
    fireEvent.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('tf-i1:s1-false')).toBeDisabled();
    expect(screen.getByTestId('tf-i1:s1-false').closest('fieldset')?.textContent).toContain('✓');
    expect(screen.getByTestId('tf-i1:s2-false').closest('fieldset')?.textContent).toContain('✗');
  });

  it('sentence-bank: lettered bank and a select with every sentence in each gap', () => {
    mount(sb);
    const item = sb.items[0]!;
    expect(screen.getByTestId('sb-sentence-A').textContent).toContain(item.sentences[0]!.text);
    const sel = screen.getByTestId('sb-t1:g1') as HTMLSelectElement;
    expect(within(sel).getAllByRole('option')).toHaveLength(1 + item.sentences.length);
    for (const g of item.gaps) fireEvent.change(screen.getByTestId(`sb-t1:${g.id}`), { target: { value: g.answer } });
    fireEvent.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByText(/8\s*\/\s*8|100\s*%/)).toBeInTheDocument();
  });
});
