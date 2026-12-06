import { useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { Button, Card } from './ui';
import { fmt } from '../i18n';
import { clearRecovery, applyImport, downloadText, prepareImport, recoveryKeys, ROLLBACK_KEY, serializeBackup, snapshot, type ImportPreview } from '../services/storage/backup';

export function BackupPanel(){
  const {t,lang}=useAppState();
  const [preview,setPreview]=useState<ImportPreview|null>(null);
  const [error,setError]=useState(false);
  const [confirming,setConfirming]=useState(false);
  const [keys,setKeys]=useState(()=>{try{return recoveryKeys();}catch{return [];}});
  const [confirmRecovery,setConfirmRecovery]=useState(false);
  const [rollback]=useState(()=>{try{return localStorage.getItem(ROLLBACK_KEY)!==null;}catch{return false;}});
  const action=(fn:()=>void)=>{try{fn();setError(false);}catch{setError(true);}};
  const skippedLabel=(key:string)=>({
    'eesti-b2:state.attempts':t.backup.attemptsLabel,
    'eesti-b2:state.mistakes':t.backup.mistakesLabel,
    'eesti-b2:state.firstAttempts':t.backup.firstAttemptsLabel,
    'eesti-b2:state.delayedChecks':t.backup.checksLabel,
  } as Record<string,string>)[key]??key;
  const date=(v:string|null)=>v?new Date(v).toLocaleString(lang):'—';
  const inspect=(text:string)=>action(()=>{setPreview(prepareImport(text));setConfirming(false);});
  return <Card className="space-y-3">
    <h2 className="text-lg font-semibold">{t.backup.title}</h2>
    <p className="text-sm text-slate-600 dark:text-slate-400">{t.backup.note}</p>
    <Button onClick={()=>action(()=>downloadText(serializeBackup(snapshot()),'eesti-b2-backup-'+new Date().toISOString().slice(0,10)+'.json'))}>{t.backup.export}</Button>
    <label className="block font-medium">{t.backup.import}<input data-testid="backup-input" className="mt-2 block max-w-full" type="file" accept=".json,application/json" onChange={async e=>{
      const file=e.target.files?.[0];e.target.value='';setPreview(null);setConfirming(false);
      if(!file)return;
      try{if(file.size>32*1024*1024)throw new Error('size');inspect(await file.text());}catch{setError(true);}
    }}/></label>
    {rollback&&<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={()=>action(()=>downloadText(localStorage.getItem(ROLLBACK_KEY)??'','eesti-b2-rollback.json'))}>{t.backup.downloadRollback}</Button><Button variant="secondary" onClick={()=>action(()=>{setPreview(null);setConfirming(false);setPreview(prepareImport(localStorage.getItem(ROLLBACK_KEY)??''));})}>{t.backup.restore}</Button></div>}
    {keys.length>0&&<div className="space-y-2"><p role="alert">{t.backup.recovered}</p>{keys.map((key,i)=><Button key={key} variant="secondary" onClick={()=>action(()=>downloadText(localStorage.getItem(key)??'','eesti-b2-recovery-'+(i+1)+'.txt'))}>{t.backup.downloadRaw} {i+1}</Button>)}
      {!confirmRecovery?<Button variant="secondary" onClick={()=>setConfirmRecovery(true)}>{t.backup.clearRecovery}</Button>:<div role="alertdialog" aria-label={t.backup.clearRecovery}><p>{t.backup.clearRecoveryWarning}</p><Button variant="danger" onClick={()=>action(()=>{clearRecovery();setKeys(recoveryKeys());setConfirmRecovery(false);window.location.reload();})}>{t.backup.clearRecoveryConfirm}</Button><Button variant="secondary" onClick={()=>setConfirmRecovery(false)}>{t.settings.resetCancel}</Button></div>}
    </div>}
    {error&&<p role="alert" data-testid="backup-error">{t.backup.error}</p>}
    {preview&&<div className="space-y-2" data-testid="backup-preview">
      <h3 className="font-semibold">{t.backup.preview}</h3>
      <p>{t.backup.created}: {date(preview.backup.exportedAt)}</p>
      <p>{fmt(t.backup.summary,{attempts:preview.attempts,mistakes:preview.mistakes,first:preview.firstAttempts})}</p>
      <p>{date(preview.from)} — {date(preview.to)}</p>
      <p>{fmt(t.backup.skipped,{count:preview.skipped.reduce((n,r)=>n+r.count,0)})}</p>
      <ul>{preview.skipped.map((r,i)=><li key={i}>{skippedLabel(r.key)}: {r.count}</li>)}</ul>
      <p className="text-sm">{t.backup.replaceWarning}</p>
      {!confirming?<Button onClick={()=>setConfirming(true)}>{t.backup.continue}</Button>:<div role="alertdialog" aria-label={t.backup.confirm}><p>{t.backup.confirm}</p><Button variant="danger" onClick={()=>action(()=>{applyImport(preview);window.location.reload();})}>{t.backup.replace}</Button></div>}
      <Button variant="secondary" onClick={()=>{setPreview(null);setConfirming(false);}}>{t.settings.resetCancel}</Button>
    </div>}
  </Card>;
}
