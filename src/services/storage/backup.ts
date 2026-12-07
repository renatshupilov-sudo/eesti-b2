import { REVIEW_NOTES_KEY, parseReviewNotes } from './reviewNotes';
import { EXERCISE_DRAFT_PREFIX, parseExerciseDraft } from './exerciseDrafts';
import { z } from 'zod';
import { STORAGE_KEY } from './schema';
import { migrateWithStatus, sanitizeAttempts, sanitizeMistakes, BACKUP_KEY } from './storage';
import { sanitizeDelayedChecks } from './delayedChecks';
import { DIAGNOSTIC_KEY, diagnosticRunSchema } from './diagnostic';
import { DICTIONARY_KEY } from './dictionary';
import { WRITING_KEY } from './writingDrafts';
import { WRITING_SESSION_KEY, WRITING_HISTORY_KEY, loadWriting } from '../exam/writingSession';
import { SESSION_KEY, load } from '../exam/session';

const PREFIX = 'eesti-b2:';
export const ROLLBACK_KEY = PREFIX + 'rollback:v1';
export const BACKUP_FORMAT = 'eesti-b2-backup';
const envelope = z.object({
  format: z.literal(BACKUP_FORMAT), version: z.literal(1), exportedAt: z.iso.datetime({offset:true}),
  entries: z.record(z.string().startsWith(PREFIX), z.string()),
});
export type Backup = z.infer<typeof envelope>;
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const count = z.number().int().nonnegative();
const timestamp = z.number().finite().nonnegative().max(8.64e15);
const examRow = z.object({startedAt:timestamp,submittedAt:timestamp,correct:count,total:count,taskIds:z.array(id).length(4).optional()}).refine(r=>r.submittedAt>=r.startedAt && r.correct<=r.total);
const writingRow = z.object({startedAt:timestamp,submittedAt:timestamp,tasks:z.array(z.object({id,words:count}))}).refine(r=>r.submittedAt>=r.startedAt);
const draft = z.object({text:z.string(),checked:z.array(z.string()),updatedAt:z.string()});
const diagnosticContainer = z.object({version:z.literal(1),history:z.array(z.unknown())});
const session = z.object({startedAt:timestamp,deadline:timestamp,submittedAt:timestamp.nullable(),answers:z.record(z.string(),z.string()),tasks:z.array(z.unknown()).length(4),mode:z.enum(['lugemine','kuulamine']).optional()});
const writingSession = z.object({startedAt:timestamp,deadline:timestamp,submittedAt:timestamp.nullable(),taskIds:z.array(id).length(2),drafts:z.record(z.string(),z.string())});
const object = (v:unknown): v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);

export function snapshot(storage: Storage = localStorage, now = new Date()): Backup {
  const entries:Record<string,string> = Object.create(null);
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(key?.startsWith(PREFIX)){
      const value=storage.getItem(key);
      if(value!==null) entries[key]=value;
    }
  }
  return {format:BACKUP_FORMAT,version:1,exportedAt:now.toISOString(),entries};
}
export function serializeBackup(backup: Backup): string {return JSON.stringify(backup,null,2);}
export interface ImportPreview {
  backup: Backup;
  entries: Record<string,string>;
  skipped: {key:string;count:number}[];
  attempts:number; mistakes:number; firstAttempts:number; from:string|null; to:string|null;
}
export function prepareImport(text:string):ImportPreview {
  const backup=envelope.parse(JSON.parse(text));
  const entries:Record<string,string>=Object.create(null);
  const skipped:ImportPreview['skipped']=[];
  const report=(key:string,count:number)=>{if(count>0){const previous=skipped.find(r=>r.key===key);if(previous)previous.count+=count;else skipped.push({key,count});}};
  let attempts=0,mistakes=0,firstAttempts=0,from:string|null=null,to:string|null=null;
  function rows<T>(key:string,v:unknown,schema:z.ZodType<T>):T[]{
    if(!Array.isArray(v)){report(key,1);return [];}
    const valid:T[]=[];
    for(const row of v){const r=schema.safeParse(row);if(r.success)valid.push(r.data);else report(key,1);}
    return valid;
  }
  for(const [key,raw] of Object.entries(backup.entries)){
    // Recovery payloads are intentionally opaque; never interpret them as live progress.
    if(key===BACKUP_KEY || key.startsWith(BACKUP_KEY+':') || key===ROLLBACK_KEY){entries[key]=raw;continue;}
    let v:unknown;
    try{v=JSON.parse(raw);}catch{report(key,1);continue;}
    if(key===STORAGE_KEY){
      const loaded=migrateWithStatus(v);
      if(loaded.status==='newer')throw new Error('Unsupported state version');
      if(loaded.status!=='ok'){report(key,1);continue;}
      const s=loaded.state;
      if(object(v)){
        for(const field of ['attempts','firstAttempts'] as const){
          if(v[field]!==undefined)report(key+'.'+field,Array.isArray(v[field])?v[field].length-sanitizeAttempts(v[field],false).length:1);
        }
        if(v.mistakes!==undefined)report(key+'.mistakes',object(v.mistakes)?Object.keys(v.mistakes).length-Object.keys(sanitizeMistakes(v.mistakes)).length:1);
        if(v.delayedChecks!==undefined)report(key+'.delayedChecks',object(v.delayedChecks)?Object.keys(v.delayedChecks).length-Object.keys(sanitizeDelayedChecks(v.delayedChecks)).length:1);
      }
      attempts=s.attempts.length;mistakes=Object.keys(s.mistakes).length;firstAttempts=s.firstAttempts?.length??0;
      const dates=[...s.attempts,...(s.firstAttempts??[])].map(a=>a.date).sort((a,b)=>Date.parse(a)-Date.parse(b));
      from=dates[0]??null;to=dates.at(-1)??null;
      entries[key]=JSON.stringify(s);continue;
    }
    if(key.startsWith(EXERCISE_DRAFT_PREFIX)){
      const parsed=parseExerciseDraft(key,v);
      if(!parsed){report(key,1);continue;}
      entries[key]=JSON.stringify(parsed);continue;
    }
    if(key===REVIEW_NOTES_KEY){
      const parsed=parseReviewNotes(v);
      if(!parsed){report(key,1);continue;}
      entries[key]=JSON.stringify(parsed);continue;
    }
    if(key===DICTIONARY_KEY){entries[key]=JSON.stringify([...new Set(rows(key,v,id))]);continue;}
    if(key===WRITING_KEY){
      if(!object(v)){report(key,1);continue;}
      const valid:Record<string,unknown>=Object.create(null);
      for(const [k,d] of Object.entries(v)){const r=draft.safeParse(d);if(id.safeParse(k).success&&r.success)valid[k]=r.data;else report(key,1);}
      entries[key]=JSON.stringify(valid);continue;
    }
    if(key===DIAGNOSTIC_KEY){
      const r=diagnosticContainer.safeParse(v);
      if(!r.success){report(key,1);continue;}
      entries[key]=JSON.stringify({version:1,history:rows(key,r.data.history,diagnosticRunSchema)});continue;
    }
    if(key===WRITING_HISTORY_KEY){entries[key]=JSON.stringify(rows(key,v,writingRow));continue;}
    if(key===PREFIX+'exam-reading-history:v1'||key===PREFIX+'exam-listening-history:v1'){entries[key]=JSON.stringify(rows(key,v,examRow));continue;}
    if(key===SESSION_KEY||key===PREFIX+'exam-listening:v1'||key===WRITING_SESSION_KEY){
      const r=(key===WRITING_SESSION_KEY?writingSession:session).safeParse(v);
      if(!r.success){report(key,1);continue;}
      const memory={getItem:(k:string)=>k===key?raw:null} as Storage;
      const valid=key===WRITING_SESSION_KEY?loadWriting(memory,0):load(memory,0,key===SESSION_KEY?'lugemine':'kuulamine');
      if(!valid){report(key,1);continue;}
      entries[key]=raw;continue;
    }
    // Future keys are exported but not imported into a version that cannot validate them.
    report(key,1);
  }
  return {backup,entries,skipped,attempts,mistakes,firstAttempts,from,to};
}
/** Preserve a raw rollback snapshot before changing any live key. Abort if quota prevents backup.
 * On a failed write, restore original keys; retain rollback even if restoration itself fails. */
export function applyImport(preview:ImportPreview,storage:Storage=localStorage):void{
  const current=snapshot(storage);
  // Avoid recursive growth of nested rollback snapshots. A prior rollback is still included in exports.
  const rollbackEntries={...current.entries};delete rollbackEntries[ROLLBACK_KEY];
  const rollback=serializeBackup({...current,entries:rollbackEntries});
  storage.setItem(ROLLBACK_KEY,rollback);
  const next={...preview.entries,[ROLLBACK_KEY]:rollback};
  try{
    // Do not remove rollback while replacing live keys.
    for(const key of Object.keys(current.entries))if(key!==ROLLBACK_KEY)storage.removeItem(key);
    for(const [key,value] of Object.entries(next))if(key!==ROLLBACK_KEY)storage.setItem(key,value);
  }catch(error){
    try{
      for(const key of Object.keys(snapshot(storage).entries))if(key!==ROLLBACK_KEY)storage.removeItem(key);
      for(const [key,value] of Object.entries(current.entries))if(key!==ROLLBACK_KEY)storage.setItem(key,value);
    }catch{/* rollback payload remains available for download */}
    throw error;
  }
}
export function downloadText(text:string,filename:string,mime='application/json'){
  const url=URL.createObjectURL(new Blob([text],{type:mime}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function recoveryKeys(storage:Storage=localStorage):string[]{
  return Object.keys(snapshot(storage).entries).filter(k=>k===BACKUP_KEY||k.startsWith(BACKUP_KEY+':'));
}

/** Delete only saved raw recovery copies, not live state or import rollback. */
export function clearRecovery(storage:Storage=localStorage):void{
  for(const key of recoveryKeys(storage))storage.removeItem(key);
  if(recoveryKeys(storage).length)throw new Error('Recovery deletion failed');
}
