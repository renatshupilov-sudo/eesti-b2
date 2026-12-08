import { describe, expect, it } from 'vitest';
import { examHistory, recordExam } from '../../src/services/exam/history';
import { start, submit } from '../../src/services/exam/session';
import { exercises } from '../../src/services/content';
import { prepareImport, serializeBackup, snapshot } from '../../src/services/storage/backup';

describe('objective exam history validation', () => {
  const readingKey = 'eesti-b2:exam-reading-history:v1';
  const listeningKey = 'eesti-b2:exam-listening-history:v1';
  const legacy = { startedAt: 1000, submittedAt: 2000, correct: 7, total: 10 };
  const valid = { ...legacy, startedAt: 3000, submittedAt: 4000, taskIds: ['historic-a', 'historic-b', 'historic-c', 'historic-d'] };
  const broken = [
    null, [], {}, { ...legacy, startedAt: -1 }, { ...legacy, submittedAt: 999 },
    { ...legacy, submittedAt: 9e15 }, { ...legacy, correct: -1 },
    { ...legacy, correct: 7.5 }, { ...legacy, correct: 11 },
    { ...legacy, total: -1 }, { ...legacy, total: '10' },
    { ...legacy, taskIds: ['one'] },
    { ...valid, taskIds: ['historic-a', 'historic-b', 'historic-c', 'bad id'] },
  ];
  it.each([['lugemine', readingKey], ['kuulamine', listeningKey]] as const)(
    'uses the same rules for direct and imported %s history', (mode, key) => {
      const raw = JSON.stringify([legacy, ...broken, valid]);
      localStorage.setItem(key, raw);
      expect(examHistory(mode)).toEqual([legacy, valid]);
      expect(localStorage.getItem(key)).toBe(raw);
      const preview = prepareImport(serializeBackup(snapshot()));
      expect(JSON.parse(preview.entries[key]!)).toEqual([legacy, valid]);
      expect(preview.skipped).toContainEqual({ key, count: broken.length });
      expect(localStorage.getItem(key)).toBe(raw);
    });
  it('retains historic IDs and existing scores when adding legacy exposure metadata', () => {
    const s = submit(start(exercises, legacy.startedAt), legacy.submittedAt);
    localStorage.setItem(readingKey, JSON.stringify([legacy, valid]));
    recordExam(s);
    recordExam(s);
    expect(examHistory()).toEqual([{ ...legacy, taskIds: s.tasks.map(e => e.id) }, valid]);
  });
  it('keeps reading and listening histories independent', () => {
    localStorage.setItem(readingKey, JSON.stringify([legacy]));
    localStorage.setItem(listeningKey, JSON.stringify([valid]));
    expect(examHistory('lugemine')).toEqual([legacy]);
    expect(examHistory('kuulamine')).toEqual([valid]);
  });
});
