import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '../../src/types/content';
import { lintOptions, startsSentence } from '../../src/services/content/optionLint';
import { validateContent } from '../../src/services/content/validate';

const base = {
  id: 'lint-test', version: 1, skill: 'grammatika', level: 'B2', topic: 'keeleope',
  title: {et:'Test',ru:'Тест'}, instruction: {et:'Test',ru:'Тест'},
  grammar: [], source:{kind:'original',name:'test'}, license:{id:'test'}, review:{status:'draft'},
};
const explanation = {et:'Selgitus',ru:'Объяснение'};
function gapItem(id:string, text:string, options:string[], answer=options[0]!) {
  return {id,text,gaps:[{id:'g1',answers:[answer],options,explanation}]};
}
function mcItem(id:string, options:string[], correct='a') {
  return {id,prompt:'Küsimus?',options:options.map((text,i)=>({id:String.fromCharCode(97+i),text})),correct,explanation};
}
function dropdown(items: ReturnType<typeof gapItem>[]) {
  return exerciseSchema.parse({...base,type:'dropdown',items});
}
function mc(items: ReturnType<typeof mcItem>[]) {
  return exerciseSchema.parse({...base,type:'multiple-choice',items});
}
describe('LINT-001 option quality',()=>{
  it('recognizes start of text and . ! ? but not ; : ,',()=>{
    for(const prefix of ['', '  ', 'Lause. ', 'Lause!\n', 'Lause? ']) expect(startsSentence(prefix+'{{g1}}','g1')).toBe(true);
    for(const prefix of ['Lause; ', 'Lause: ', 'Lause, ', 'Lause ']) expect(startsSentence(prefix+'{{g1}}','g1')).toBe(false);
  });
  it('rejects lowercase initial options and uppercase medial options, including Estonian letters',()=>{
    const ex=dropdown([gapItem('i1','{{g1}} läheb.',['Õige','vale']),gapItem('i2','Ta ütles; {{g1}} läheb.',['õige','Vale'])]);
    expect(lintOptions(ex).errors).toHaveLength(2);
    expect(lintOptions(dropdown([gapItem('i1','Lause. {{g1}} läheb.',['Õige','Vale']),gapItem('i2','Ta ütles; {{g1}} läheb.',['õige','vale'])])).errors).toEqual([]);
  });
  it('ignores uncased initial characters',()=>{
    expect(lintOptions(dropdown([gapItem('i1','{{g1}} inimest.',['12','20'])])).errors).toEqual([]);
  });
  it('warns only above two occurrences across distinct gaps; correct choices do not count',()=>{
    const item=(n:number)=>gapItem('i'+n,'Ta {{g1}}.',['loeb','kirjutab']);
    expect(lintOptions(dropdown([item(1),item(2)])).warnings).toEqual([]);
    const ex=dropdown([item(1),item(2),item(3)]);
    expect(lintOptions(ex).warnings).toEqual([expect.stringContaining('kirjutab')]);
    expect(lintOptions(ex).errors).toEqual([]);
  });
  it('also counts repeated MC distractors, not correct options',()=>{
    const ex=mc([mcItem('i1',['a','b']),mcItem('i2',['a','b']),mcItem('i3',['a','b'])]);
    expect(lintOptions(ex).warnings).toEqual([expect.stringContaining('"b"')]);
  });
  it('warns at exactly 50% strictly longest answers, not ties or below threshold',()=>{
    const long=mcItem('i1',['pikem','ei']);
    const tie=mcItem('i2',['jah','või']);
    const short=mcItem('i3',['ei','pikem']);
    expect(lintOptions(mc([long,tie])).warnings).toEqual([expect.stringContaining('1/2')]);
    expect(lintOptions(mc([long,tie,short])).warnings).toEqual([]);
    expect(lintOptions(mc([tie])).warnings).toEqual([]);
  });
  it('rejects duplicates after case, NFC and whitespace normalization in both formats',()=>{
    expect(lintOptions(dropdown([gapItem('i1','{{g1}}.',['Õige','O\u0303ige'])])).errors).toEqual([expect.stringContaining('duplicate option')]);
    expect(lintOptions(mc([mcItem('i1',['Sama vastus',' sama  VASTUS '])])).errors).toEqual([expect.stringContaining('duplicate option')]);
  });
  it('separates warnings from blocking validation issues',()=>{
    const ex=dropdown([1,2,3].map(n=>gapItem('i'+n,'Ta {{g1}}.',['loeb','kirjutab'])));
    const topics=[{id:'keeleope',name:{et:'Keel',ru:'Язык'}}];
    const grammar=[{id:'sidesonad',name:{et:'Sidesõnad',ru:'Союзы'}}];
    const file='data/grammatika/lint-test.json';
    const good=validateContent({[file]:ex},topics,grammar);
    expect(good.issues).toEqual([]);
    expect(good.warnings).toEqual([{file,message:expect.stringContaining('kirjutab')}]);
    const bad=structuredClone(ex);
    if(bad.type!=='dropdown') throw new Error('fixture');
    bad.items[0]!.gaps[0]!.options=['loeb','Kirjutab'];
    expect(validateContent({[file]:bad},topics,grammar).issues).toEqual([expect.objectContaining({file,message:expect.stringContaining('capitalization')})]);
  });
});
