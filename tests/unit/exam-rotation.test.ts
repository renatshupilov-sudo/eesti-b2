import { beforeEach, describe, expect, it } from 'vitest';
import { leastRecentlySeen } from '../../src/services/exam/rotation';
import { exercises } from '../../src/services/content';
import { start, submit } from '../../src/services/exam/session';
import { examHistory, recordExam } from '../../src/services/exam/history';
import { prepareImport, serializeBackup, snapshot, applyImport } from '../../src/services/storage/backup';
beforeEach(()=>localStorage.clear());
describe('EXAM-003 history',()=>{
  it('retains task IDs in history and backup, including legacy rows',()=>{
    const key='eesti-b2:exam-reading-history:v1';
    const legacy={startedAt:1,submittedAt:2,correct:1,total:35};
    localStorage.setItem(key,JSON.stringify([legacy]));
    const s=submit(start(exercises,1000),2000);
    recordExam(s);recordExam(s);
    expect(examHistory()).toEqual([legacy,expect.objectContaining({taskIds:s.tasks.map(e=>e.id)})]);
    const p=prepareImport(serializeBackup(snapshot()));
    expect(p.skipped).toEqual([]);
    localStorage.clear();applyImport(p);
    expect(examHistory()[1]?.taskIds).toEqual(s.tasks.map(e=>e.id));
  });
  it('uses latest exposure rather than earliest, with deterministic ties',()=>{
    const pool=[{id:'a'},{id:'b'},{id:'c'}];
    const history=[{startedAt:10,taskIds:['a']},{startedAt:20,taskIds:['b']},{startedAt:30,taskIds:['a']}];
    expect(leastRecentlySeen(pool,history,1)?.id).toBe('c');
    expect(leastRecentlySeen(pool,[...history,{startedAt:40,taskIds:['c']}],1)?.id).toBe('b');
    expect(leastRecentlySeen(pool,[],42)).toEqual(leastRecentlySeen([...pool].reverse(),[],42));
  });
});
