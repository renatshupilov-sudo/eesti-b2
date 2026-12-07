import { beforeEach, describe, expect, it } from 'vitest';
import { readCorruptReviewNotes, clearCorruptReviewNotes, REVIEW_NOTES_KEY, loadReviewNotes, saveReviewNote, reviewState, reviewMarkdown, type ReviewNote } from '../../src/services/storage/reviewNotes';
import { applyImport, prepareImport, serializeBackup, snapshot } from '../../src/services/storage/backup';
import { exercises, reviewExercises } from '../../src/services/content';
const note: ReviewNote = { kind:'exercise', id:'test', version:1, decision:'sobib', comment:'Tere\n# test', updatedAt:'2026-12-06T12:00:00Z' };
beforeEach(()=>localStorage.clear());
describe('REVIEW-001',()=>{
  it('stores local notes with version and marks changed versions stale',()=>{
    expect(reviewState(note)).toBe('unseen');
    expect(saveReviewNote(note)).not.toBeNull();
    expect(loadReviewNotes().data.notes).toEqual([note]);
    expect(reviewState(note,note)).toBe('current');
    expect(reviewState({...note,version:2},note)).toBe('stale');
    expect(reviewMarkdown(loadReviewNotes().data,[{...note,version:2}])).toContain('State: stale');
    expect(reviewMarkdown(loadReviewNotes().data,[note])).toContain('    # test');
  });
  it('retains notes for unknown or outdated content through backup',()=>{
    saveReviewNote(note);
    const b=serializeBackup(snapshot());
    localStorage.removeItem(REVIEW_NOTES_KEY);
    const p=prepareImport(b);
    expect(p.skipped).toEqual([]);
    applyImport(p);
    expect(loadReviewNotes().data.notes).toEqual([note]);
  });
  it('protects corrupt notes and reports invalid backup records',()=>{
    localStorage.setItem(REVIEW_NOTES_KEY,'{"version":99,"notes":[]}');
    expect(loadReviewNotes().failed).toBe(true);
    expect(saveReviewNote(note)).toBeNull();
    expect(prepareImport(serializeBackup(snapshot())).skipped).toContainEqual({key:REVIEW_NOTES_KEY,count:1});
  });
  it('downloads exact corrupt data and clears only the confirmed snapshot',()=>{
    const raw = '{broken\n';
    localStorage.setItem(REVIEW_NOTES_KEY,raw);
    localStorage.setItem('other','keep');
    expect(readCorruptReviewNotes()).toBe(raw);
    expect(localStorage.getItem(REVIEW_NOTES_KEY)).toBe(raw);
    expect(clearCorruptReviewNotes('different')).toBe(false);
    expect(clearCorruptReviewNotes(raw)).toBe(true);
    expect(localStorage.getItem(REVIEW_NOTES_KEY)).toBeNull();
    expect(localStorage.getItem('other')).toBe('keep');
    expect(saveReviewNote(note)).not.toBeNull();
    expect(readCorruptReviewNotes()).toBeNull();
    expect(clearCorruptReviewNotes(raw)).toBe(false);
    expect(loadReviewNotes().data.notes).toEqual([note]);
  });
  it('handles empty corrupt strings and refuses changed or inaccessible storage',()=>{
    localStorage.setItem(REVIEW_NOTES_KEY,'');
    expect(readCorruptReviewNotes()).toBe('');
    localStorage.setItem(REVIEW_NOTES_KEY,'new corruption');
    expect(clearCorruptReviewNotes('')).toBe(false);
    expect(localStorage.getItem(REVIEW_NOTES_KEY)).toBe('new corruption');
    const blocked={getItem:()=>{throw new Error('blocked');}} as unknown as Storage;
    expect(readCorruptReviewNotes(blocked)).toBeNull();
    expect(clearCorruptReviewNotes('new corruption',blocked)).toBe(false);
  });
  it('does not expose drafts through the ordinary production/test pool',()=>{
    expect(reviewExercises.length).toBeGreaterThan(0);
    expect(reviewExercises.every(e=>e.review.status==='draft')).toBe(true);
    expect(exercises.every(e=>e.review.status!=='draft')).toBe(true);
  });
});
