import { describe, expect, it } from 'vitest';
import { exercises } from '../../src/services/content';
import { evaluateExercise } from '../../src/engine/evaluate';
import { INTERVALS, selectCheck, updateDelayedChecks, type DelayedChecks } from '../../src/services/storage/delayedChecks';
import { recordAttempt, resetProgress } from '../../src/services/storage/progress';
import { defaultState } from '../../src/services/storage/schema';
import { migrate } from '../../src/services/storage/storage';
import { dragDrop } from './fixtures';

const DAY = 86400000;
const start = Date.parse('2026-12-01T10:00:00Z');
const origin = exercises.find(e => e.id === 'ma-ja-da-tegevusnimi')!;
const topic = 'ma-da-infinitiiv';
const incorrect = evaluateExercise(origin, { q1: 'b' });
const correct = (e: typeof origin) => evaluateExercise(e, {}).map(r => ({ ...r, status: 'correct' as const }));

describe('TRAIN-002', () => {
  it('schedules and advances through all five intervals only on explicit due checks', () => {
    let rows = updateDelayedChecks({}, origin, incorrect, start);
    expect(rows[topic]?.dueAt).toBe(start + DAY);
    for (let i=0; i<INTERVALS.length; i++) {
      const row = rows[topic]!;
      const chosen = selectCheck(row, exercises)!;
      expect(chosen.exercise.id).not.toBe(row.lastExerciseId);
      expect(updateDelayedChecks(rows, chosen.exercise, correct(chosen.exercise), row.dueAt-1, topic, exercises)).toEqual(rows);
      expect(updateDelayedChecks(rows, chosen.exercise, correct(chosen.exercise), row.dueAt, undefined, exercises)).toEqual(rows);
      rows = updateDelayedChecks(rows, chosen.exercise, correct(chosen.exercise), row.dueAt, topic, exercises);
      expect(rows[topic]?.completed).toBe(i===4);
      if(i<4) expect(rows[topic]?.dueAt).toBe(row.dueAt + INTERVALS[i+1]! * DAY);
    }
  });
  it('resets on a wrong answer, never advances on blank or unverified, and labels fallback', () => {
    let rows: DelayedChecks = updateDelayedChecks({}, origin, incorrect, start);
    const row = rows[topic]!;
    expect(selectCheck(row,[origin])?.fallback).toBe(true);
    expect(selectCheck(row,[{...origin,review:{status:'draft'}}])).toBeNull();
    expect(updateDelayedChecks(rows,origin,evaluateExercise(origin,{}),row.dueAt,topic,[origin])).toEqual(rows);
    expect(updateDelayedChecks(rows,origin,correct(origin).map(r=>({...r,status:'unverified' as const})),row.dueAt,topic,[origin])).toEqual(rows);
    rows=updateDelayedChecks(rows,origin,correct(origin),row.dueAt,topic,[origin]);
    expect(rows[topic]?.stage).toBe(1);
    rows=updateDelayedChecks(rows,origin,incorrect,start+2*DAY);
    expect(rows[topic]).toMatchObject({stage:0,dueAt:start+3*DAY,completed:false});
  });
  it('migrates existing errors without losing history or settings, and clears on reset', () => {
    const s=recordAttempt(defaultState('ru'),dragDrop,evaluateExercise(dragDrop,{'i1:g1':'vend'}),new Date(start));
    const { delayedChecks: _drop, ...legacy }=s;
    const migrated=migrate({...legacy,schemaVersion:1});
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.attempts).toEqual(s.attempts);
    expect(migrated.mistakes).toEqual(s.mistakes);
    expect(migrated.settings).toEqual(s.settings);
    expect(migrated.delayedChecks?.osastav?.dueAt).toBe(start+DAY);
    expect(migrate(migrated)).toEqual(migrated);
    expect(resetProgress(migrated).delayedChecks).toEqual({});
  });
});
