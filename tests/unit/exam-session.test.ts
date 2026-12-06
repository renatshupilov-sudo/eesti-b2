import { describe, expect, it } from 'vitest';
import { exercises } from '../../src/services/content';
import { answer, assemble, DURATION_MS, isExpired, load, remainingMs, save, start, submit } from '../../src/services/exam/session';

describe('reading exam session', () => {
  it('selects four published formats', () => {
    const tasks = assemble(exercises);
    expect(tasks.map(t => t.type)).toEqual(['multiple-choice','paragraph-match','dropdown','sentence-bank']);
    expect(tasks.every(t => t.skill === 'lugemine' && !['draft','rejected'].includes(t.review.status))).toBe(true);
  });
  it('uses an absolute deadline and restores answers after reload', () => {
    const s = answer(start(exercises, 1000), 'q1', 'a', 2000);
    save(s);
    const restored = load(localStorage, 3000)!;
    expect(restored.answers.q1).toBe('a');
    expect(remainingMs(restored, 3000)).toBe(DURATION_MS - 2000);
    expect(isExpired(restored, restored.deadline)).toBe(true);
    expect(load(localStorage, restored.deadline)?.submittedAt).toBe(restored.deadline);
  });
  it('locks answers and submission after deadline', () => {
    const s = start(exercises, 1000);
    const done = answer(s, 'q1', 'late', s.deadline);
    expect(done.answers).toEqual({});
    expect(done.submittedAt).toBe(s.deadline);
    expect(submit(done, s.deadline + 1000)).toBe(done);
  });
});
