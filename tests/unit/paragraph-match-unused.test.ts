import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '../../src/types/content';
import { evaluateExercise } from '../../src/engine/evaluate';
import raw from '../../data/lugemine/taiskasvanuope-keskeas-loigud-ja-vaited.json';

describe('paragraph matching with two unused statements',()=>{
  const ex=exerciseSchema.parse(raw);
  it('has six distinct matches and two unused statements',()=>{
    expect(ex.type).toBe('paragraph-match');
    expect(raw.passage.paragraphs).toHaveLength(6);
    expect(raw.items[0]!.statements.map(s=>s.paragraph).sort((a,b)=>a-b)).toEqual([0,0,1,2,3,4,5,6]);
  });
  it('distinguishes explicit no-match from unanswered and wrong paragraph',()=>{
    const r=evaluateExercise(ex,{'i1:s4':'0','i1:s7':'2'});
    expect(r.find(x=>x.key==='i1:s4')).toMatchObject({status:'correct',expected:['—']});
    expect(r.find(x=>x.key==='i1:s7')).toMatchObject({status:'incorrect',expected:['—']});
    expect(r.find(x=>x.key==='i1:s1')?.status).toBe('unanswered');
    expect(evaluateExercise(ex,{'i1:s1':'0'}).find(x=>x.key==='i1:s1')?.status).toBe('incorrect');
  });
});
