import { beforeEach, describe, expect, it } from 'vitest';
import { dragDrop } from './fixtures';
import { exerciseDraftKey, loadExerciseDraft, saveExerciseDraft, deleteExerciseDraft } from '../../src/services/storage/exerciseDrafts';
import { clearRecovery, prepareImport, serializeBackup, snapshot, ROLLBACK_KEY } from '../../src/services/storage/backup';
import { BACKUP_KEY } from '../../src/services/storage/storage';

beforeEach(()=>localStorage.clear());
describe('UX-001',()=>{
  it('round-trips partial answers, nulls and shuffle seed',()=>{
    expect(saveExerciseDraft(dragDrop,123,{'i1:g1':'venda','i2:g2':null})).toBe(true);
    expect(loadExerciseDraft(dragDrop)).toMatchObject({status:'restored',draft:{exerciseVersion:1,seed:123,responses:{'i1:g1':'venda','i2:g2':null}}});
    expect(deleteExerciseDraft(dragDrop)).toBe(true);
    expect(loadExerciseDraft(dragDrop).status).toBe('empty');
  });
  it('never applies an outdated draft and leaves it until a new answer',()=>{
    saveExerciseDraft(dragDrop,123,{'i1:g1':'vend'});
    const newer={...dragDrop,version:2};
    expect(loadExerciseDraft(newer)).toEqual({status:'outdated'});
    expect(loadExerciseDraft(dragDrop).status).toBe('restored');
    saveExerciseDraft(newer,456,{'i1:g1':'venda'});
    expect(loadExerciseDraft(newer).draft?.seed).toBe(456);
  });
  it('reports unreadable drafts until a new valid answer replaces them',()=>{
    const key=exerciseDraftKey(dragDrop.id);
    localStorage.setItem(key,'broken');
    expect(loadExerciseDraft(dragDrop).status).toBe('failed');
    expect(deleteExerciseDraft(dragDrop)).toBe(false);
    expect(localStorage.getItem(key)).toBe('broken');
    expect(saveExerciseDraft(dragDrop,123,{'i1:g1':'venda'})).toBe(true);
    expect(loadExerciseDraft(dragDrop)).toMatchObject({status:'restored',draft:{seed:123,responses:{'i1:g1':'venda'}}});
  });
  it('includes drafts in validated backup imports',()=>{
    saveExerciseDraft(dragDrop,123,{'i1:g1':'venda'});
    const key=exerciseDraftKey(dragDrop.id);
    const p=prepareImport(serializeBackup(snapshot()));
    expect(p.skipped).toEqual([]);
    expect(JSON.parse(p.entries[key]!)).toMatchObject({seed:123,responses:{'i1:g1':'venda'}});
  });
  it('deletes only raw recovery copies',()=>{
    localStorage.setItem(BACKUP_KEY,'raw');
    localStorage.setItem(BACKUP_KEY+':1','raw2');
    localStorage.setItem(ROLLBACK_KEY,'keep');
    localStorage.setItem('eesti-b2:state','keep');
    clearRecovery();
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
    expect(localStorage.getItem(BACKUP_KEY+':1')).toBeNull();
    expect(localStorage.getItem(ROLLBACK_KEY)).toBe('keep');
    expect(localStorage.getItem('eesti-b2:state')).toBe('keep');
  });
});
