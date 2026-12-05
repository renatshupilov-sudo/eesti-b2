import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GrammarLessons } from '../../src/components/GrammarLessons';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { grammarLessons, grammarLessonSchema, validateGrammarLessons } from '../../src/services/content/grammarLessons';
import { getExercise, grammarCategories, exercises } from '../../src/services/content';
import { defaultState } from '../../src/services/storage/schema';

describe('grammar lessons', () => {
  it('has unique taxonomy ids and valid practice links', () => {
    expect(new Set(grammarLessons.map(l => l.id)).size).toBe(grammarLessons.length);
    for (const lesson of grammarLessons) {
      expect(grammarCategories.some(g => g.id === lesson.id)).toBe(true);
      for (const id of lesson.practice) expect(getExercise(id)).toBeDefined();
    }
  });
  it('rejects missing and duplicate practice links and unknown taxonomy', () => {
    const first = grammarLessons[0]!;
    expect(validateGrammarLessons(grammarLessons, grammarCategories, exercises)).toEqual([]);
    expect(validateGrammarLessons([{ ...first, practice: ['missing'] }], grammarCategories, exercises)).not.toEqual([]);
    expect(validateGrammarLessons([{ ...first, practice: [first.practice[0], first.practice[0]] }], grammarCategories, exercises)).not.toEqual([]);
    expect(validateGrammarLessons([{ ...first, id: 'missing' }], grammarCategories, exercises)).not.toEqual([]);
    expect(validateGrammarLessons([first, first], grammarCategories, exercises)).not.toEqual([]);
  });
  it('rejects unsafe sources', () => {
    expect(grammarLessonSchema.safeParse({ ...grammarLessons[0], source: 'https://example.com' }).success).toBe(false);
  });
  it('opens a lesson and offers a practice link', async () => {
    const user = userEvent.setup();
    render(<AppStateProvider initial={defaultState()}><GrammarLessons /></AppStateProvider>);
    const lesson = grammarLessons[0]!;
    await user.click(screen.getByText(lesson.title.et));
    const details = screen.getByText(lesson.title.et).closest('details')!;
    expect(details).toHaveAttribute('open');
    expect(within(details).getByText(lesson.rule.et)).toBeInTheDocument();
    expect(within(details).getByRole('link', { name: /EKI allikas/ })).toHaveAttribute('href', lesson.source);
    expect(within(details).getByRole('link', { name: getExercise(lesson.practice[0]!)!.title.et })).toHaveAttribute('href', '#/harjutus/' + lesson.practice[0]);
  });
  it('shows Russian explanations and original Estonian examples', async () => {
    const user = userEvent.setup();
    render(<AppStateProvider initial={defaultState('ru')}><GrammarLessons /></AppStateProvider>);
    const lesson = grammarLessons[0]!;
    await user.click(screen.getByText(lesson.title.ru));
    expect(screen.getByText(lesson.rule.ru)).toBeInTheDocument();
    expect(screen.getByText(lesson.examples[0]!.et)).toHaveAttribute('lang', 'et');
    expect(screen.getByText(lesson.examples[0]!.ru)).toHaveAttribute('lang', 'ru');
  });
});
