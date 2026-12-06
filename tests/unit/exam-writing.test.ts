import { describe, expect, it } from 'vitest';
import { getWritingTask, writingTasks, countWords, wordBand } from '../../src/services/content/writingTasks';
import { writingSamples } from '../../src/services/exam/writingSamples';
import { startWriting, updateDraft, saveWriting, loadWriting, recordWriting, writingHistory, submit, remainingMs, WRITING_DURATION_MS, WRITING_SESSION_KEY } from '../../src/services/exam/writingSession';

describe('writing exam', () => {
  it('provides a sample in the advisory word band for every writing task', () => {
    expect(Object.keys(writingSamples).sort()).toEqual(writingTasks.map(task => task.id).sort());
    for (const task of writingTasks) {
      const band = wordBand(task.targetWords);
      const words = countWords(writingSamples[task.id]!);
      expect(words, task.id).toBeGreaterThanOrEqual(band.min);
      expect(words, task.id).toBeLessThanOrEqual(band.max);
    }
  });
  it('selects two required tasks and rotates on retry', () => {
    const s = startWriting(1000);
    expect(s.taskIds.map(id => getWritingTask(id)?.kind)).toEqual(['poolametlik-kiri', 'kokkuvote-arvamus']);
    expect(s.taskIds.map(id => getWritingTask(id)?.targetWords)).toEqual([140, 180]);
    const next = startWriting(2000, s.taskIds);
    expect(next.taskIds.every(id => !s.taskIds.includes(id))).toBe(true);
    expect([...s.taskIds, ...next.taskIds].every(id => !!writingSamples[id])).toBe(true);
  });
  it('restores text and absolute deadline and rejects late edits', () => {
    const s = startWriting(1000);
    const id = s.taskIds[0]!;
    const edited = updateDraft(s, id, 'Tere päevast!', 2000);
    saveWriting(edited);
    expect(loadWriting(localStorage, 3000)?.drafts[id]).toBe('Tere päevast!');
    expect(remainingMs(loadWriting(localStorage, 3000)!, 3000)).toBe(WRITING_DURATION_MS - 2000);
    const late = updateDraft(edited, id, 'late', s.deadline);
    expect(late.drafts[id]).toBe('Tere päevast!');
    expect(late.submittedAt).toBe(s.deadline);
    expect(loadWriting(localStorage, s.deadline)?.submittedAt).toBe(s.deadline);
  });
  it('records only completion and word counts once, without a score', () => {
    const s = startWriting(10000);
    const id = s.taskIds[0]!;
    recordWriting(s);
    expect(writingHistory().some(r => r.startedAt === s.startedAt)).toBe(false);
    const done = submit(updateDraft(s, id, 'Tere päevast!', 11000), 12000);
    recordWriting(done);
    recordWriting(done);
    const records = writingHistory().filter(r => r.startedAt === s.startedAt);
    expect(records).toHaveLength(1);
    expect(records[0]?.tasks[0]?.words).toBe(2);
    expect(records[0]).not.toHaveProperty('correct');
  });
  it('rejects unknown task ids', () => {
    const s = startWriting(1000);
    localStorage.setItem(WRITING_SESSION_KEY, JSON.stringify({ ...s, taskIds: ['missing', s.taskIds[1]] }));
    expect(loadWriting(localStorage, 2000)).toBeNull();
  });
});
