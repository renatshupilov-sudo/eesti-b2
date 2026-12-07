import { describe, expect, it } from 'vitest';
import { exercises } from '../../src/services/content';
import { assemble } from '../../src/services/exam/session';
import type { ExamExposure } from '../../src/services/exam/rotation';

describe('listening exam rotation', () => {
  const originals = assemble(exercises, [], 'kuulamine');
  // Keep the actual eligibility rules and give each slot three candidates.
  const pool = originals.flatMap(e => [
    e, { ...e, id: e.id + '-rotation-two' }, { ...e, id: e.id + '-rotation-three' },
  ]);
  it('uses unseen items first, then the least recently seen in each slot', () => {
    const history: ExamExposure[] = [];
    for (let i = 0; i < 3; i++) {
      const tasks = assemble(pool, [], 'kuulamine', history, 42);
      expect(tasks.every(e => !history.some(row => row.taskIds.includes(e.id)))).toBe(true);
      history.push({ startedAt: 1000 + i, taskIds: tasks.map(e => e.id) });
    }
    const next = assemble(pool, [], 'kuulamine', history, 99);
    expect(next.map(e => e.id)).toEqual(history[0]!.taskIds);
    expect(assemble([...pool].reverse(), [], 'kuulamine', history, 99).map(e => e.id))
      .toEqual(next.map(e => e.id));
  });
  it('avoids the immediately previous attempt even if it is not in completed history', () => {
    const previous = assemble(pool, [], 'kuulamine', [], 42).map(e => e.id);
    expect(assemble(pool, previous, 'kuulamine', [], 42).every(e => !previous.includes(e.id))).toBe(true);
  });
  it('keeps slot format, status and synthetic-audio eligibility unchanged', () => {
    const draft = { ...originals[0]!, id: originals[0]!.id + '-draft', review: { status: 'draft' as const } };
    const silent = { ...originals[1]!, id: originals[1]!.id + '-silent', synthAudio: undefined };
    const tasks = assemble([draft, silent, ...pool], [], 'kuulamine', [], 42);
    expect(tasks.map(e => e.type)).toEqual(['multiple-choice', 'multiple-choice', 'fill-gaps', 'true-false']);
    expect(tasks[0]?.id).toMatch(/^b2-luhitekstid-/);
    expect(tasks[1]?.id).toMatch(/^b2-intervjuu-/);
    expect(tasks.every(e => !!e.synthAudio && !['draft','rejected'].includes(e.review.status))).toBe(true);
  });
  it('still permits a repeated slot if there is only one eligible item', () => {
    expect(assemble(originals, originals.map(e => e.id), 'kuulamine', [], 42).map(e => e.id))
      .toEqual(originals.map(e => e.id));
  });
});
