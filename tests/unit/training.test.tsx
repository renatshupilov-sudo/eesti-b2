import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { exercises } from '../../src/services/content';
import type { AttemptRecord, MistakeRecord } from '../../src/services/storage/schema';
import { grammarTrend, trainingPlan, weakCategories, weekStart, weeklyTrend } from '../../src/services/storage/training';
import type { Exercise } from '../../src/types/content';

const ex = (id: string, grammar: string[]): Exercise =>
  ({ id, grammar, skill: 'grammatika', type: 'dropdown', version: 1 }) as unknown as Exercise;

const attempt = (exerciseId: string, date: string, total: number, correct: number, grammar: string[] = []): AttemptRecord => ({
  exerciseId, exerciseVersion: 1, exerciseType: 'dropdown', skill: 'grammatika', grammar, topic: 't',
  date, total, correct, incorrect: total - correct, unanswered: 0,
});

const mistake = (exerciseId: string, slot: string, lastResult: MistakeRecord['lastResult'], grammar: string[], last = '2026-12-01T10:00:00Z'): MistakeRecord => ({
  id: `${exerciseId}::${slot}`, exerciseId, exerciseType: 'dropdown', exerciseVersion: 1, skill: 'grammatika', slotKey: slot,
  context: '', given: 'x', expected: ['y'], grammar, topic: 't', firstWrongAt: last, lastWrongAt: last,
  attempts: 1, wrongCount: 1, lastResult, lastCheckedAt: last,
});

describe('weekly trend', () => {
  it('weeks start on Monday', () => {
    expect(weekStart(new Date('2026-12-06T23:00:00Z'))).toBe('2026-11-30'); // Sunday
    expect(weekStart(new Date('2026-11-30T00:00:00Z'))).toBe('2026-11-30'); // Monday
  });

  it('groups answers per week, keeps empty weeks and ignores old or corrupt dates', () => {
    const now = new Date('2026-12-06T12:00:00Z');
    const rows = weeklyTrend([
      attempt('a', '2026-12-01T10:00:00Z', 4, 3),
      attempt('b', '2026-12-02T10:00:00Z', 6, 3),
      attempt('c', '2026-11-24T10:00:00Z', 2, 2),
      attempt('d', '2025-01-01T10:00:00Z', 9, 9),
      attempt('e', 'garbage', 9, 9),
    ], now, 4);
    expect(rows.map((r) => r.week)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
    expect(rows[3]).toMatchObject({ attempts: 2, answers: 10, correct: 6, percent: 60 });
    expect(rows[2]).toMatchObject({ answers: 2, percent: 100 });
    expect(rows[0]).toMatchObject({ answers: 0, percent: null });
  });
});

describe('grammar trend', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  it('compares the last 14 days with earlier answers', () => {
    const a = [attempt('x', '2026-11-01T10:00:00Z', 10, 4, ['osastav']), attempt('x', '2026-12-05T10:00:00Z', 10, 9, ['osastav'])];
    expect(grammarTrend(a, 'osastav', now)).toEqual({ earlier: 40, recent: 90, trend: 'up' });
    expect(grammarTrend(a.slice(1), 'osastav', now).trend).toBeNull();
  });
});

describe('training plan', () => {
  const available = [ex('e1', ['osastav']), ex('e2', ['osastav']), ex('e3', ['rektsioon']), ex('e4', ['osastav']), ex('e5', [])];

  it('is empty without data', () => {
    expect(trainingPlan([], [], available)).toEqual([]);
  });

  it('puts exercises with the most open mistakes first and skips corrected or removed ones', () => {
    const m = [
      mistake('e3', 'a', 'incorrect', ['rektsioon']),
      mistake('e1', 'a', 'incorrect', ['osastav']),
      mistake('e1', 'b', 'unanswered', ['osastav']),
      mistake('e2', 'a', 'correct', ['osastav']),
      mistake('gone', 'a', 'incorrect', ['osastav']),
    ];
    const plan = trainingPlan([attempt('e1', '2026-12-01T10:00:00Z', 2, 0, ['osastav'])], m, available);
    expect(plan[0]).toEqual({ exerciseId: 'e1', reason: 'open-mistakes', open: 2 });
    expect(plan[1]).toEqual({ exerciseId: 'e3', reason: 'open-mistakes', open: 1 });
    expect(plan.map((p) => p.exerciseId)).not.toContain('gone');
    // weak category osastav: untried exercises first, then ones tried longest ago
    expect(plan.slice(2)).toEqual([
      { exerciseId: 'e2', reason: 'new-in-grammar', open: 0, grammar: 'osastav' },
      { exerciseId: 'e4', reason: 'new-in-grammar', open: 0, grammar: 'osastav' },
    ]);
  });

  it('treats a category with a low share of correct answers as weak even without open mistakes', () => {
    const a = [attempt('e3', '2026-12-01T10:00:00Z', 10, 5, ['rektsioon']), attempt('e1', '2026-12-01T10:00:00Z', 10, 10, ['osastav'])];
    expect(weakCategories(a, [])).toEqual(['rektsioon']);
    expect(trainingPlan(a, [], available)).toEqual([{ exerciseId: 'e3', reason: 'weak-grammar', open: 0, grammar: 'rektsioon' }]);
  });

  it('respects the limit', () => {
    const m = available.map((e) => mistake(e.id, 'a', 'incorrect', e.grammar));
    expect(trainingPlan([], m, available, 3)).toHaveLength(3);
  });
});

function renderApp(hash: string) {
  window.location.hash = hash;
  return render(<AppStateProvider><App /></AppStateProvider>);
}

describe('training page', () => {
  it('new user gets an honest empty state', () => {
    renderApp('/treening');
    expect(screen.getByTestId('training-empty')).toBeInTheDocument();
  });

  it('a wrong answer puts the exercise first in the plan and progress shows the weekly table', async () => {
    const user = userEvent.setup();
    expect(exercises.some((e) => e.id === 'tais-ja-osasihitis')).toBe(true);
    renderApp('/harjutus/tais-ja-osasihitis');
    await user.selectOptions(screen.getByTestId('select-i3:g3'), 'see film');
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));

    await act(async () => { window.location.hash = '/treening'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByTestId('plan-reason-tais-ja-osasihitis')).toHaveTextContent('Parandamata vigu: 1');
    expect(screen.getByTestId('training-weak')).toBeInTheDocument();

    await act(async () => { window.location.hash = '/minu-edusammud'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByTestId('weekly-table')).toBeInTheDocument();
    expect(screen.getByTestId('stat-words')).toHaveTextContent('0');
  });
});
