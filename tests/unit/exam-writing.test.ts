import { prepareImport, serializeBackup, snapshot } from '../../src/services/storage/backup';
import { describe, expect, it } from 'vitest';
import { getWritingTask, writingTasks, countWords, wordBand } from '../../src/services/content/writingTasks';
import { writingSamples } from '../../src/services/exam/writingSamples';
import { preserveUnrestorableWriting, startWriting, updateDraft, saveWriting, loadWriting, recordWriting, writingHistory, submit, remainingMs, WRITING_DURATION_MS, WRITING_SESSION_KEY, WRITING_HISTORY_KEY } from '../../src/services/exam/writingSession';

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
    expect(['poolametlik-kiri','mitteametlik-kiri']).toContain(getWritingTask(s.taskIds[0]!)?.kind);
    expect(['kokkuvote-arvamus','arutlev-tekst']).toContain(getWritingTask(s.taskIds[1]!)?.kind);
    expect(s.taskIds.map(id => getWritingTask(id)?.targetWords)).toEqual([140, 180]);
    const next = startWriting(2000, s.taskIds);
    expect(next.taskIds.every(id => !s.taskIds.includes(id))).toBe(true);
    expect([...s.taskIds, ...next.taskIds].every(id => !!writingSamples[id])).toBe(true);
  });
  it('uses every eligible writing task before repeating and then chooses the oldest', () => {
    const history: {startedAt:number;taskIds:string[]}[] = [];
    const seen = [new Set<string>(), new Set<string>()];
    const slot = (kinds: string[]) => writingTasks.filter(task => kinds.includes(task.kind)).length;
    const n = slot(['poolametlik-kiri','mitteametlik-kiri']);
    expect(slot(['kokkuvote-arvamus','arutlev-tekst'])).toBe(n);
    for (let i=0;i<n;i++) {
      const s = startWriting(1000+i, [], history, 42);
      s.taskIds.forEach((id,j) => { expect(seen[j]!.has(id)).toBe(false); seen[j]!.add(id); });
      history.push({startedAt:s.startedAt,taskIds:s.taskIds});
    }
    expect(startWriting(2000, [], history, 99).taskIds).toEqual(history[0]!.taskIds);
    expect(startWriting(2000, [], history, 99)).toEqual(startWriting(2000, [], history, 99));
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

describe('writing storage consistency', () => {
  it('rejects the same malformed history rows on direct load and backup import', () => {
    const valid = { startedAt: 1000, submittedAt: 2000, tasks: [
      { id: 'historic-task-no-longer-in-pool', words: 140 },
      { id: 'another-task', words: 0 },
    ] };
    const broken = [
      { ...valid, startedAt: -1 },
      { ...valid, submittedAt: 999 },
      { ...valid, submittedAt: 9e15 },
      { ...valid, tasks: [{ id: 'another-task', words: -1 }] },
      { ...valid, tasks: [{ id: 'another-task', words: 1.5 }] },
      { ...valid, tasks: [{ id: 'bad ID', words: 1 }] },
      { ...valid, tasks: [{ id: 'another-task', words: '2' }] },
      null,
    ];
    const raw = JSON.stringify([valid, ...broken]);
    localStorage.setItem(WRITING_HISTORY_KEY, raw);
    expect(writingHistory()).toEqual([valid]);
    expect(localStorage.getItem(WRITING_HISTORY_KEY)).toBe(raw);
    const preview = prepareImport(serializeBackup(snapshot()));
    expect(JSON.parse(preview.entries[WRITING_HISTORY_KEY]!)).toEqual([valid]);
    expect(preview.skipped).toContainEqual({ key: WRITING_HISTORY_KEY, count: broken.length });
    expect(localStorage.getItem(WRITING_HISTORY_KEY)).toBe(raw);
  });
  it('rejects negative and out-of-range session timestamps without changing saved data', () => {
    const s = startWriting(1000);
    for (const startedAt of [-1, 8.64e15]) {
      const raw = JSON.stringify({ ...s, startedAt, deadline: startedAt + WRITING_DURATION_MS });
      localStorage.setItem(WRITING_SESSION_KEY, raw);
      expect(loadWriting(localStorage, 0)).toBeNull();
      expect(localStorage.getItem(WRITING_SESSION_KEY)).toBe(raw);
    }
  });
  it('accepts the exact supported timestamp boundaries on both storage paths', () => {
    for (const startedAt of [0, 8.64e15 - WRITING_DURATION_MS]) {
      const s = startWriting(startedAt);
      saveWriting(s);
      expect(loadWriting(localStorage, startedAt)).toEqual(s);
      const preview = prepareImport(serializeBackup(snapshot()));
      expect(JSON.parse(preview.entries[WRITING_SESSION_KEY]!)).toEqual(s);
      expect(preview.skipped.some(row => row.key === WRITING_SESSION_KEY)).toBe(false);
    }
  });
});

describe('writing task revision guard', () => {
  it('does not silently attach an old draft to a changed prompt or version', () => {
    const s = startWriting(1000);
    const id = s.taskIds[0]!;
    saveWriting(updateDraft(s, id, 'Minu mustand.', 1500));
    const raw = localStorage.getItem(WRITING_SESSION_KEY)!;
    expect(JSON.parse(raw).taskRevisions).toHaveLength(2);
    for (const patch of [{ situation: 'Uus ülesanne.' }, { version: getWritingTask(id)!.version + 1 }]) {
      const pool = writingTasks.map(task => task.id === id ? { ...task, ...patch } : task);
      expect(loadWriting(localStorage, 2000, pool)).toBeNull();
      expect(localStorage.getItem(WRITING_SESSION_KEY)).toBe(raw);
    }
    expect(loadWriting(localStorage, 2000, writingTasks.map(task => task.id === id ? { ...task, note: 'New independent review note.' } : task))?.drafts[id]).toBe('Minu mustand.');
    expect(loadWriting(localStorage, 2000)?.drafts[id]).toBe('Minu mustand.');
    const preview = prepareImport(serializeBackup(snapshot()));
    expect(preview.entries[WRITING_SESSION_KEY]).toBe(raw);
  });
  it('accepts a legacy session and guards it on the next save', () => {
    const s = startWriting(1000);
    const legacy = { ...s, taskRevisions: undefined, drafts: { [s.taskIds[0]!]: 'Vana mustand.' } };
    localStorage.setItem(WRITING_SESSION_KEY, JSON.stringify(legacy));
    const loaded = loadWriting(localStorage, 2000)!;
    expect(loaded.taskRevisions).toBeUndefined();
    saveWriting(loaded);
    expect(loadWriting(localStorage, 2000)?.taskRevisions).toEqual(s.taskRevisions);
    expect(loadWriting(localStorage, 2000)?.drafts).toEqual(legacy.drafts);
  });
  it('rejects malformed or partial revision fields', () => {
    const s = startWriting(1000);
    for (const taskRevisions of [null, [], ['not a revision'], [null, null], 'wrong']) {
      const raw = JSON.stringify({ ...s, taskRevisions });
      localStorage.setItem(WRITING_SESSION_KEY, raw);
      expect(loadWriting(localStorage, 2000)).toBeNull();
      expect(localStorage.getItem(WRITING_SESSION_KEY)).toBe(raw);
    }
  });
  it('archives exact incompatible data once without overwriting earlier copies', () => {
    const prefix = 'eesti-b2:test-writing-recovery';
    const raw = 'old draft record';
    localStorage.setItem(WRITING_SESSION_KEY, raw);
    localStorage.setItem(prefix + ':exam-kirjutamine', 'previous draft');
    preserveUnrestorableWriting(localStorage, prefix);
    preserveUnrestorableWriting(localStorage, prefix);
    expect(localStorage.getItem(prefix + ':exam-kirjutamine')).toBe('previous draft');
    expect(localStorage.getItem(prefix + ':exam-kirjutamine:1')).toBe(raw);
    expect(localStorage.getItem(prefix + ':exam-kirjutamine:2')).toBeNull();
    expect(localStorage.getItem(WRITING_SESSION_KEY)).toBe(raw);
    localStorage.removeItem(prefix + ':exam-kirjutamine');
    localStorage.removeItem(prefix + ':exam-kirjutamine:1');
  });
  it('throws on archive quota failure without replacing the old draft', () => {
    const raw = 'old draft record';
    const storage = { getItem: (key: string) => key === WRITING_SESSION_KEY ? raw : null, setItem: () => { throw new Error('quota'); } } as unknown as Storage;
    expect(() => preserveUnrestorableWriting(storage, 'recovery')).toThrow('quota');
    expect(storage.getItem(WRITING_SESSION_KEY)).toBe(raw);
  });
});
