import { describe, expect, it } from 'vitest';
import { exercises } from '../../src/services/content';
import { answer, assemble, DURATION_MS, LISTENING_DURATION_MS, SESSION_KEY, isExpired, load, remainingMs, save, start, submit } from '../../src/services/exam/session';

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

describe('exam followups and listening', () => {
  it('rotates every format with an unused candidate', () => {
    const first = assemble(exercises);
    const second = assemble(exercises, first.map(e => e.id));
    first.forEach((e, i) => {
      if (exercises.some(other => other.id !== e.id && other.skill === e.skill && other.type === e.type && other.level === 'B2' && !['draft','rejected'].includes(other.review.status))) {
        expect(second[i]?.id).not.toBe(e.id);
      }
    });
  });
  it('stores ids and resolves current content, rejecting missing ids', () => {
    const s = start(exercises, 1000);
    save(s);
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY)!);
    expect(raw.tasks).toEqual(s.tasks.map(e => e.id));
    expect(load(localStorage, 2000)?.tasks).toEqual(s.tasks);
    raw.tasks[0] = 'missing-task';
    localStorage.setItem(SESSION_KEY, JSON.stringify(raw));
    expect(load(localStorage, 2000)).toBeNull();
  });
  it('selects distinct published listening formats and restores independent deadline', () => {
    const reading = start(exercises, 1000);
    save(reading);
    const s = start(exercises, 2000, [], 'kuulamine');
    expect(s.tasks.map(e => e.type)).toEqual(['multiple-choice','multiple-choice','fill-gaps','true-false']);
    expect(s.tasks[0]?.id).toMatch(/^b2-luhitekstid-/);
    expect(s.tasks[1]?.id).toMatch(/^b2-intervjuu-/);
    expect(s.tasks.every(e => e.skill === 'kuulamine' && e.synthAudio && !['draft','rejected'].includes(e.review.status))).toBe(true);
    expect(s.deadline).toBe(2000 + LISTENING_DURATION_MS);
    save(answer(s, 'q1', 'a', 3000));
    expect(load(localStorage, 4000, 'kuulamine')?.answers.q1).toBe('a');
    expect(load(localStorage, s.deadline, 'kuulamine')?.submittedAt).toBe(s.deadline);
    expect(load(localStorage, 4000)?.deadline).toBe(reading.deadline);
  });
});
