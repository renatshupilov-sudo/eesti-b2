import { describe, expect, it } from 'vitest';
import { exercises } from '../../src/services/content';
import { examResults } from '../../src/services/exam/history';
import { preserveUnrestorableSession, answer, assemble, eligibleReading, DURATION_MS, LISTENING_DURATION_MS, SESSION_KEY, isExpired, load, remainingMs, save, start, submit } from '../../src/services/exam/session';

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
      if (exercises.some(other => other.id !== e.id && eligibleReading(other,i))) {
        expect(second[i]?.id).not.toBe(e.id);
      }
    });
  });
  it('excludes practice-only formats, short MC and paragraph zero, even when published', () => {
    const first = assemble(exercises);
    const match = first[1]!;
    if (match.type !== 'paragraph-match') throw new Error('fixture');
    const bad = { ...match, id: 'practice-zero', items: match.items.map(i => ({...i, statements:i.statements.map((s,j) => j === 0 ? {...s,paragraph:0} : s)})) };
    expect(eligibleReading(bad,1)).toBe(false);
    expect(eligibleReading(exercises.find(e=>e.id==='kaugtoo-plussid-ja-miinused')!,0)).toBe(false);
    expect(eligibleReading(exercises.find(e=>e.type==='paragraph-order')!,3)).toBe(false);
    expect(assemble([bad,...exercises], [], 'lugemine', [], 42).map(e=>e.id)).not.toContain(bad.id);
  });
  it('chooses unseen then least recently seen independently per part', () => {
    const originals = assemble(exercises);
    const pool = originals.flatMap(e => [e, {...e,id:e.id+'-two'}, {...e,id:e.id+'-three'}]);
    const history: {startedAt:number;taskIds:string[]}[] = [];
    for(let i=0;i<3;i++){
      const tasks=assemble(pool, [], 'lugemine',history,42);
      expect(tasks.every(e=>!history.some(h=>h.taskIds.includes(e.id)))).toBe(true);
      history.push({startedAt:1000+i,taskIds:tasks.map(e=>e.id)});
    }
    expect(assemble(pool, [], 'lugemine',history,99).map(e=>e.id)).toEqual(history[0]!.taskIds);
    expect(assemble([...pool].reverse(), [], 'lugemine',history,99).map(e=>e.id)).toEqual(history[0]!.taskIds);
  });
  it('stores ids and revision guards, rejecting missing ids', () => {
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


describe('exam session storage validation', () => {
  function restoreWith(patch: Record<string, unknown>, mode: 'lugemine' | 'kuulamine' = 'lugemine') {
    const s = start(exercises, 1000, [], mode);
    const raw = JSON.stringify({ ...s, tasks: s.tasks.map(e => e.id), ...patch });
    // Isolated storage: verify that loading an invalid record never mutates it.
    const storage = {
      getItem: () => raw,
      setItem: () => { throw new Error('load must not write'); },
      removeItem: () => { throw new Error('load must not remove'); },
    } as unknown as Storage;
    return load(storage, 2000, mode);
  }
  it.each([
    { answers: [] },
    { answers: { q1: 42 } },
    { answers: { q1: null } },
    { answers: { q1: ['a'] } },
    { answers: null },
    { mode: 'kuulamine' },
    { startedAt: -1, deadline: DURATION_MS - 1 },
    { deadline: '4201000' },
    { submittedAt: 999 },
    { submittedAt: 1000 + DURATION_MS + 1 },
  ])('rejects invalid saved reading data: %j', patch => {
    expect(restoreWith(patch)).toBeNull();
  });
  it('accepts a legacy session without an explicit mode and valid string answers', () => {
    const restored = restoreWith({ mode: undefined, answers: { q1: 'a' } });
    expect(restored?.mode).toBe('lugemine');
    expect(restored?.answers).toEqual({ q1: 'a' });
  });
  it('accepts a submitted session at the deadline', () => {
    expect(restoreWith({ submittedAt: 1000 + DURATION_MS })?.submittedAt)
      .toBe(1000 + DURATION_MS);
  });
  it('applies the same validation to listening sessions', () => {
    expect(restoreWith({ answers: { q1: false } }, 'kuulamine')).toBeNull();
    expect(restoreWith({ mode: 'lugemine' }, 'kuulamine')).toBeNull();
    expect(restoreWith({ answers: { q1: 'b' } }, 'kuulamine')?.answers)
      .toEqual({ q1: 'b' });
  });
});


describe('exam content revision guard', () => {
  it('refuses to regrade a saved attempt against changed keys or a changed version', () => {
    const s = start(exercises, 1000);
    const task = s.tasks[0]!;
    if (task.type !== 'multiple-choice') throw new Error('fixture');
    const item = task.items[0]!;
    // Match the exact answer-key namespace used by ExamPage and examResults.
    const key = task.id + '/' + item.id;
    save(answer(s, key, item.correct, 1500));
    const raw = localStorage.getItem(SESSION_KEY)!;
    expect(JSON.parse(raw).taskRevisions).toHaveLength(4);
    const restored = load(localStorage, 2000)!;
    expect(restored.answers[key]).toBe(item.correct);
    expect(examResults(restored).filter(result => result.status === 'correct')).toHaveLength(1);
    const changed = { ...task, items: task.items.map((q, i) => i === 0 ? { ...q, correct: q.options.find(o => o.id !== q.correct)!.id } : q) };
    const changedPool = exercises.map(e => e.id === task.id ? changed : e);
    expect(examResults({ ...restored, tasks: [changed, ...restored.tasks.slice(1)] }).filter(result => result.status === 'correct')).toHaveLength(0);
    expect(load(localStorage, 2000, 'lugemine', changedPool)).toBeNull();
    const reviewedPool = exercises.map(e => e.id === task.id ? { ...e, review: { ...e.review, note: 'New independent review note.' } } : e);
    expect(load(localStorage, 2000, 'lugemine', reviewedPool)?.answers[key]).toBe(item.correct);
    expect(load(localStorage, 2000, 'lugemine', exercises.map(e => e.id === task.id ? { ...e, version: e.version + 1 } : e))).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBe(raw);
    expect(load(localStorage, 2000)?.answers[key]).toBe(item.correct);
  });
  it('retains the exact old record in recovery storage before replacement', () => {
    const raw = 'old incompatible raw attempt';
    localStorage.setItem(SESSION_KEY, raw);
    const prefix = 'eesti-b2:test-recovery';
    localStorage.setItem(prefix + ':exam-lugemine', 'earlier recovery');
    preserveUnrestorableSession(localStorage, 'lugemine', prefix);
    expect(localStorage.getItem(prefix + ':exam-lugemine')).toBe('earlier recovery');
    expect(localStorage.getItem(prefix + ':exam-lugemine:1')).toBe(raw);
    expect(localStorage.getItem(SESSION_KEY)).toBe(raw);
    preserveUnrestorableSession(localStorage, 'lugemine', prefix);
    expect(localStorage.getItem(prefix + ':exam-lugemine:2')).toBeNull();
    localStorage.removeItem(prefix + ':exam-lugemine');
    localStorage.removeItem(prefix + ':exam-lugemine:1');
  });
  it('does not replace the live record if recovery cannot be written', () => {
    const raw = 'old record';
    const storage = { getItem: (key: string) => key === SESSION_KEY ? raw : null, setItem: () => { throw new Error('quota'); } } as unknown as Storage;
    expect(() => preserveUnrestorableSession(storage, 'lugemine', 'recovery')).toThrow('quota');
    expect(storage.getItem(SESSION_KEY)).toBe(raw);
  });
});
