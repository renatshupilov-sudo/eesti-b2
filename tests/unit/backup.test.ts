import { beforeEach, describe, expect,it } from 'vitest';
import { applyImport, prepareImport, serializeBackup, snapshot, ROLLBACK_KEY, recoveryKeys } from '../../src/services/storage/backup';
import { defaultState, STORAGE_KEY } from '../../src/services/storage/schema';
import { loadStateWithStatus, BACKUP_KEY } from '../../src/services/storage/storage';
import { recordAttempt } from '../../src/services/storage/progress';
import { evaluateExercise } from '../../src/engine/evaluate';
import { dragDrop } from './fixtures';

beforeEach(()=>localStorage.clear());
describe('STORE-001',()=>{
  it('exports all app keys and restores progress, drafts, dictionary, and history without changing unrelated storage',()=>{
    const s=recordAttempt(defaultState('ru'),dragDrop,evaluateExercise(dragDrop,{'i1:g1':'vend'}),new Date('2026-12-01T10:00:00Z'));
    localStorage.setItem(STORAGE_KEY,JSON.stringify(s));
    localStorage.setItem('eesti-b2:dictionary:v1',JSON.stringify(['test']));
    localStorage.setItem('eesti-b2:writing:v1',JSON.stringify({task:{text:'Tere',checked:[],updatedAt:'2026-12-01'}}));
    localStorage.setItem('eesti-b2:exam-reading-history:v1',JSON.stringify([{startedAt:1,submittedAt:2,correct:1,total:2}]));
    localStorage.setItem('other-app','keep');
    const exported=serializeBackup(snapshot());
    localStorage.setItem(STORAGE_KEY,JSON.stringify(defaultState()));
    const preview=prepareImport(exported);
    expect(preview.attempts).toBe(1);expect(preview.mistakes).toBe(1);
    expect(preview.skipped).toEqual([]);
    applyImport(preview);
    expect(loadStateWithStatus().state.attempts).toEqual(s.attempts);
    expect(localStorage.getItem('other-app')).toBe('keep');
    expect(JSON.parse(localStorage.getItem('eesti-b2:dictionary:v1')!)).toEqual(['test']);
    expect(JSON.parse(localStorage.getItem(ROLLBACK_KEY)!).entries[STORAGE_KEY]).toBe(JSON.stringify(defaultState()));
  });
  it('reports individual broken records and refuses future formats',()=>{
    const s=recordAttempt(defaultState(),dragDrop,evaluateExercise(dragDrop,{'i1:g1':'vend'}));
    localStorage.setItem(STORAGE_KEY,JSON.stringify({...s,attempts:[...s.attempts,{}]}));
    localStorage.setItem('eesti-b2:dictionary:v1',JSON.stringify(['valid',42]));
    const b=snapshot();const p=prepareImport(serializeBackup(b));
    expect(p.attempts).toBe(1);
    expect(p.skipped).toEqual(expect.arrayContaining([{key:STORAGE_KEY+'.attempts',count:1},{key:'eesti-b2:dictionary:v1',count:1}]));
    expect(()=>prepareImport(JSON.stringify({...b,version:99}))).toThrow();
  });
  it('preserves corrupt raw state and does not overwrite previous recovery',()=>{
    localStorage.setItem(STORAGE_KEY,'{broken');
    expect(loadStateWithStatus().status).toBe('corrupt');
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{broken');
    localStorage.setItem(STORAGE_KEY,JSON.stringify({...defaultState(),attempts:[{}]}));
    expect(loadStateWithStatus().status).toBe('corrupt');
    expect(recoveryKeys()).toHaveLength(2);
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{broken');
  });
  it('does not replace data when rollback cannot be written',()=>{
    const p=prepareImport(serializeBackup(snapshot()));
    localStorage.setItem(STORAGE_KEY,'original');
    const blocked={get length(){return localStorage.length;},key:(i:number)=>localStorage.key(i),getItem:(k:string)=>localStorage.getItem(k),setItem:()=>{throw new Error('quota');},removeItem:(k:string)=>localStorage.removeItem(k)} as unknown as Storage;
    expect(()=>applyImport(p,blocked)).toThrow();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('original');
  });
});
