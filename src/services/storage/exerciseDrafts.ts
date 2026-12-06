import { z } from 'zod';
import type { Exercise } from '../../types/content';
import { evaluateExercise, type Responses } from '../../engine/evaluate';
export const EXERCISE_DRAFT_PREFIX = 'eesti-b2:exercise-draft:v1:';
export const exerciseDraftSchema = z.object({
  version:z.literal(1), exerciseId:z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  exerciseVersion:z.number().int().positive(), seed:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  responses:z.record(z.string(),z.string().nullable()),
});
export type ExerciseDraft=z.infer<typeof exerciseDraftSchema>;
export const exerciseDraftKey=(id:string)=>EXERCISE_DRAFT_PREFIX+id;
export function parseExerciseDraft(key:string,raw:unknown):ExerciseDraft|null{
  const result=exerciseDraftSchema.safeParse(raw);
  return result.success && exerciseDraftKey(result.data.exerciseId)===key?result.data:null;
}
export type DraftLoad={status:'empty'|'restored'|'outdated'|'failed';draft?:ExerciseDraft};
export function loadExerciseDraft(exercise:Exercise,storage?:Storage):DraftLoad{
  try{
    const store=storage??localStorage;
    const key=exerciseDraftKey(exercise.id);
    const raw=store.getItem(key);
    if(raw===null)return {status:'empty'};
    const draft=parseExerciseDraft(key,JSON.parse(raw));
    if(!draft)return {status:'failed'};
    if(draft.exerciseVersion!==exercise.version)return {status:'outdated'};
    const keys=new Set(evaluateExercise(exercise,{}).map(r=>r.key));
    if(Object.keys(draft.responses).some(k=>!keys.has(k)))return {status:'failed'};
    return {status:'restored',draft};
  }catch{return {status:'failed'};}
}
export function saveExerciseDraft(exercise:Exercise,seed:number,responses:Responses,storage?:Storage):boolean{
  try{
    const store=storage??localStorage;
    const key=exerciseDraftKey(exercise.id);
    const old=store.getItem(key);
    if(old!==null&&!parseExerciseDraft(key,JSON.parse(old)))return false;
    const draft=exerciseDraftSchema.parse({version:1,exerciseId:exercise.id,exerciseVersion:exercise.version,seed,responses:Object.fromEntries(Object.entries(responses).filter(([,v])=>v!==undefined))});
    store.setItem(key,JSON.stringify(draft));return true;
  }catch{return false;}
}
export function deleteExerciseDraft(exercise:Exercise,storage?:Storage):boolean{
  try{
    const store=storage??localStorage;const key=exerciseDraftKey(exercise.id);
    const raw=store.getItem(key);
    if(raw!==null&&!parseExerciseDraft(key,JSON.parse(raw)))return false;
    store.removeItem(key);return store.getItem(key)===null;
  }catch{return false;}
}
