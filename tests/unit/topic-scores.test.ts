import { describe, expect, it } from 'vitest';
import { evaluateExercise } from '../../src/engine/evaluate';
import { exercises, getExercise } from '../../src/services/content';
import { exerciseSchema } from '../../src/types/content';
import { crossCheckExercise } from '../../src/services/content/validate';
import { recordAttempt } from '../../src/services/storage/progress';
import { defaultState } from '../../src/services/storage/schema';
import { migrate } from '../../src/services/storage/storage';
import { statsByGrammar, overallStats, problemCategories } from '../../src/services/storage/stats';
import { grammarTrend } from '../../src/services/storage/training';
import { updateDelayedChecks, selectCheck } from '../../src/services/storage/delayedChecks';

const source = getExercise('tegusonade-rektsioon')!;
if (source.type !== 'dropdown') throw new Error('Expected dropdown');
const mixed = { ...source, items: source.items.slice(0, 3).map((item, index) => ({
  ...item, grammar: ['rektsioon'], gaps: item.gaps.map(gap => index === 1 ? { ...gap, grammar: ['kaanded'] } : index === 2 ? { ...gap, grammar: [] } : gap),
})) };
const now = new Date('2026-12-01T10:00:00Z');

describe('STAT-002', () => {
  it('resolves slot > item > exercise, including empty override and persisted per-topic counts', () => {
    const results = evaluateExercise(mixed, { 'i1:g1': 'ajalugu', 'i2:g2': 'uuest projektist' });
    expect(results.map(r => r.grammar)).toEqual([['rektsioon'], ['kaanded'], []]);
    const state = recordAttempt(defaultState(), mixed, results, now);
    expect(Object.values(state.mistakes)[0]?.grammar).toEqual(['rektsioon']);
    expect(problemCategories(Object.values(state.mistakes))).toEqual([{id:'rektsioon',open:1}]);
    expect(Object.keys(state.delayedChecks ?? {})).toEqual(['rektsioon']);
    const stats = statsByGrammar(state.firstAttempts!);
    expect(stats.get('rektsioon')).toMatchObject({answers:1,correct:0,percent:0});
    expect(stats.get('kaanded')).toMatchObject({answers:1,correct:1,percent:100});
    expect(overallStats(state.attempts)).toMatchObject({answers:3,correct:1});
    expect(migrate(state)).toEqual(state);
  });
  it('retains old mixed totals but excludes unsupported attribution; single-tag legacy totals remain', () => {
    const state = recordAttempt(defaultState(), mixed, evaluateExercise(mixed, {}), now);
    const {topicScores: _drop, ...legacy} = state.attempts[0]!;
    const migrated = migrate({...state,schemaVersion:2,attempts:[legacy],firstAttempts:[legacy]});
    expect(migrated.attempts).toEqual([legacy]);
    expect(statsByGrammar(migrated.attempts).size).toBe(0);
    expect(overallStats(migrated.attempts).answers).toBe(3);
    expect(statsByGrammar([{...legacy,grammar:['kaanded']}]).get('kaanded')?.answers).toBe(3);
  });
  it('validates tags at both levels and preserves them through schema parsing', () => {
    const tax = {topics:new Set([source.topic]),grammar:new Set(['rektsioon','kaanded'])};
    expect(crossCheckExercise(exerciseSchema.parse(mixed),tax)).toEqual([]);
    const bad = {...mixed,items:[{...mixed.items[0]!,grammar:['unknown','unknown']}]};
    expect(crossCheckExercise(exerciseSchema.parse(bad),tax).join(' ')).toMatch(/unknown grammar category.*duplicate grammar category/);
  });
  it('does not reset or block a successful target check because a different topic is wrong', () => {
    const first = evaluateExercise(mixed, {'i1:g1':'ajalugu'});
    const rows = updateDelayedChecks({},mixed,first,now.getTime());
    const row = rows.rektsioon!;
    const alternative = {...mixed,id:'other'};
    const selection = selectCheck(row,[mixed,alternative])!;
    expect(selection.exercise.id).toBe('other');
    const next = updateDelayedChecks(rows,alternative,evaluateExercise(alternative,{'i1:g1':'ajaloost','i2:g2':'uut projekti'}),row.dueAt,'rektsioon',[mixed,alternative]);
    expect(next.rektsioon?.stage).toBe(1);
    expect(next.kaanded?.stage).toBe(0);
  });
  it('uses topic-specific counts in grammar trends', () => {
    const a=recordAttempt(defaultState(),mixed,evaluateExercise(mixed,{'i1:g1':'ajalugu','i2:g2':'uuest projektist'}),now).attempts[0]!;
    const b={...a,date:'2026-12-20T10:00:00Z'};
    expect(grammarTrend([a,b],'kaanded',new Date('2026-12-21T00:00:00Z'))).toEqual({earlier:100,recent:100,trend:'same'});
    expect(exercises.some(e=>e.id===source.id)).toBe(true);
  });
});
