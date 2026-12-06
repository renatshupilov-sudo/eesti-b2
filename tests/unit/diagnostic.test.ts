import { describe, expect, it } from 'vitest';
import { exercises, isPublished } from '../../src/services/content';
import { BLUEPRINT, diagnosticTasks, diagnosticScores, diagnosticWeak, finishDiagnostic, loadDiagnostics, saveDiagnostic, DIAGNOSTIC_KEY } from '../../src/services/storage/diagnostic';
import { trainingPlan } from '../../src/services/storage/training';

describe('TRAIN-001', () => {
  it('uses the fixed published blueprint in order and rejects missing or draft material', () => {
    const tasks = diagnosticTasks();
    expect(tasks.map(e => e.id)).toEqual(BLUEPRINT.map(e => e.id));
    expect(tasks.every(isPublished)).toBe(true);
    expect(() => diagnosticTasks(tasks.slice(1))).toThrow();
    expect(() => diagnosticTasks(tasks.map(e => ({ ...e, review: { status: 'draft' } })))).toThrow();
  });
  it('saves versioned history and keeps first scores separate from retakes', () => {
    localStorage.removeItem(DIAGNOSTIC_KEY);
    const tasks = diagnosticTasks();
    const first = finishDiagnostic(tasks, {}, 1000, 2000);
    saveDiagnostic(first);
    const next = { ...first, startedAt: 3000, completedAt: 4000, records: first.records.map(a => ({ ...a, date: new Date(4000).toISOString(), correct: a.total, incorrect: 0, unanswered: 0, unverified: 0 })) };
    saveDiagnostic(next);
    saveDiagnostic(next);
    const history = loadDiagnostics();
    expect(history).toHaveLength(2);
    expect(diagnosticScores(history).every(s => s.percent === 0)).toBe(true);
    expect(diagnosticWeak(history)).toHaveLength(7);
    expect(diagnosticWeak(history, first.records.slice(0,6))).toEqual([]);
  });
  it('uses diagnostic weak topics for an empty training plan', () => {
    const first = finishDiagnostic(diagnosticTasks(), {}, 1000, 2000);
    const plan = trainingPlan([], [], exercises, 6, [], diagnosticWeak([first]));
    expect(plan).toHaveLength(6);
    expect(plan.every(p => p.reason === 'diagnostic')).toBe(true);
  });
});
