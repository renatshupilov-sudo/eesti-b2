import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { getExercise } from '../../src/services/content';
import { crossCheckExercise } from '../../src/services/content/validate';
import { evaluateExercise, excerpt, paragraphLabel, summarize } from '../../src/engine/evaluate';
import { defaultState } from '../../src/services/storage/schema';
import type { Exercise, ExerciseOf } from '../../src/types/content';

const tax = { topics: new Set(['linn-ja-maa', 'too-ja-karjaar', 'igapaevaelu']), grammar: new Set<string>() };
const pm = getExercise('linnaaiad-loigud-ja-vaited') as ExerciseOf<'paragraph-match'>;
const po = getExercise('toovestluseks-valmistumine-loikude-jarjekord') as ExerciseOf<'paragraph-order'>;

describe('v0.3 reading: engine', () => {
  it('labels paragraphs A–Z and shortens excerpts at a word boundary', () => {
    expect([1, 2, 6, 26].map(paragraphLabel)).toEqual(['A', 'B', 'F', 'Z']);
    expect(paragraphLabel(0)).toBe('?');
    expect(excerpt('lühike')).toBe('lühike');
    const long = 'sõna '.repeat(40).trim();
    expect(excerpt(long).endsWith(' …')).toBe(true);
    expect(excerpt(long).length).toBeLessThanOrEqual(82);
  });

  it('paragraph-match: statement correct only for its paragraph; one paragraph may answer several', () => {
    const st = pm.items[0]!.statements;
    const all = Object.fromEntries(st.map((s) => [`i1:${s.id}`, String(s.paragraph)]));
    expect(summarize(evaluateExercise(pm, all))).toMatchObject({ total: 8, correct: 8 });
    const r = evaluateExercise(pm, { 'i1:s1': '1', 'i1:s2': '3' });
    expect(r.find((x) => x.key === 'i1:s1')).toMatchObject({ status: 'incorrect', given: 'A', expected: ['B'] });
    expect(r.find((x) => x.key === 'i1:s2')?.status).toBe('correct');
    expect(r.find((x) => x.key === 'i1:s3')?.status).toBe('unanswered');
    // paragraphs C and F are each the answer to two statements
    const counts = st.reduce<Record<number, number>>((m, s) => ({ ...m, [s.paragraph]: (m[s.paragraph] ?? 0) + 1 }), {});
    expect(counts[3]).toBe(2);
    expect(counts[6]).toBe(2);
  });

  it('paragraph-order: fixed first paragraph is not a slot; positions are 2..n', () => {
    const paras = po.items[0]!.paragraphs;
    const correct = Object.fromEntries(paras.slice(1).map((p, i) => [`t1:${p.id}`, String(i + 2)]));
    const r = evaluateExercise(po, correct);
    expect(r.map((x) => x.key)).not.toContain('t1:p1');
    expect(summarize(r)).toMatchObject({ total: paras.length - 1, correct: paras.length - 1 });
    const swapped = evaluateExercise(po, { ...correct, 't1:p2': '3', 't1:p3': '2' });
    expect(summarize(swapped)).toMatchObject({ correct: paras.length - 3, incorrect: 2 });
  });
});

describe('v0.3 reading: validation', () => {
  it('real content passes', () => {
    expect(crossCheckExercise(pm, tax)).toEqual([]);
    expect(crossCheckExercise(po, tax)).toEqual([]);
  });

  it('rejects a paragraph number outside the passage, a missing passage and duplicate statements', () => {
    const item = pm.items[0]!;
    const bad = { ...pm, items: [{ ...item, statements: [...item.statements, { ...item.statements[0]!, id: 'x', paragraph: 7 }] }] } as Exercise;
    const errs = crossCheckExercise(bad, tax);
    expect(errs.some((e) => e.includes('paragraph 7 does not exist'))).toBe(true);
    expect(errs.some((e) => e.includes('duplicate statement'))).toBe(true);
    expect(crossCheckExercise({ ...pm, passage: undefined } as Exercise, tax)).toContain('paragraph-match needs a passage');
  });

  it('paragraph-order may not show a passage (it would give the order away)', () => {
    const withPassage = { ...po, passage: { title: 'x', paragraphs: ['a'] } } as Exercise;
    expect(crossCheckExercise(withPassage, tax)).toContain('paragraph-order must not have a passage');
  });
});

describe('v0.3 reading: UI', () => {
  const mount = (ex: Exercise) =>
    render(
      <AppStateProvider initial={defaultState()}>
        <ExercisePlayer exercise={ex} initialSeed={3} />
      </AppStateProvider>,
    );

  it('paragraph-match: lettered passage, select per statement, check shows result', () => {
    mount(pm);
    expect(screen.getByTestId('passage-paragraph-1').textContent?.startsWith('A')).toBe(true);
    const sel = screen.getByTestId('pm-i1:s1') as HTMLSelectElement;
    expect(within(sel).getAllByRole('option')).toHaveLength(1 + pm.passage!.paragraphs.length);
    fireEvent.change(sel, { target: { value: '2' } });
    fireEvent.change(screen.getByTestId('pm-i1:s2'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(sel).toBeDisabled();
    expect(sel.closest('li')?.textContent).toContain('✓');
    expect(screen.getByTestId('pm-i1:s2').closest('li')?.textContent).toContain('✗');
  });

  it('paragraph-order: first paragraph fixed, others shuffled with position selects', () => {
    mount(po);
    const first = po.items[0]!.paragraphs[0]!;
    expect(screen.getByText(first.text)).toBeInTheDocument();
    expect(screen.queryByTestId('po-t1:p1')).toBeNull();
    const sel = screen.getByTestId('po-t1:p2') as HTMLSelectElement;
    expect(within(sel).getAllByRole('option').map((o) => o.textContent)).toEqual(['— koht —', '2', '3', '4', '5', '6']);
    for (const [i, p] of po.items[0]!.paragraphs.slice(1).entries())
      fireEvent.change(screen.getByTestId(`po-t1:${p.id}`), { target: { value: String(i + 2) } });
    fireEvent.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByText(/5\s*\/\s*5|100\s*%/)).toBeInTheDocument();
  });
});
