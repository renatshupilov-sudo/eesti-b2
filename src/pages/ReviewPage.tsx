import { useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { Card, Button, PageTitle } from '../components/ui';
import { SKILLS, type Skill, type Localized } from '../types/content';
import { reviewExercises } from '../services/content';
import { writingTasks } from '../services/content/writingTasks';
import { writingSamples } from '../services/exam/writingSamples';
import { ExercisePlayer } from './ExercisePage';
import { downloadText } from '../services/storage/backup';
import { readCorruptReviewNotes, clearCorruptReviewNotes, loadReviewNotes, reviewKey, reviewState, saveReviewNote, reviewMarkdown, type ReviewTarget, type ReviewNote } from '../services/storage/reviewNotes';

type Row = ReviewTarget & { title: Localized; skill: Skill; status: 'draft' | 'prototype' };
const queue: Row[] = [
  ...reviewExercises.map(e => ({ kind: 'exercise' as const, id: e.id, version: e.version, title: e.title, skill: e.skill, status: 'draft' as const })),
  ...writingTasks.filter(w => w.status === 'prototype').map(w => ({ kind: 'writing' as const, id: w.id, version: w.version, title: w.title, skill: 'kirjutamine' as const, status: 'prototype' as const })),
];
const field = 'w-full min-h-11 rounded-lg border border-slate-400 bg-white p-2 dark:bg-slate-900 dark:border-slate-600';

function NoteEditor({ row, note }: { row: Row; note?: ReviewNote }) {
  const { t } = useAppState();
  const q = t.reviewQueue;
  const [decision, setDecision] = useState<ReviewNote['decision'] | ''>(reviewState(row, note) === 'current' ? note!.decision : '');
  const [comment, setComment] = useState(note?.comment ?? '');
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [stored, setStored] = useState(note);
  return <Card className="space-y-3">
    <p className="break-all text-sm">{row.id} · {q.version} {row.version} · {q[row.status]}</p>
    <p data-testid="review-note-state">{q[reviewState(row, stored)]}{reviewState(row, stored) === 'stale' && ' · ' + q.oldVersion + ' ' + stored!.version}</p>
    <label className="block">{q.decision}
      <select className={field} data-testid="review-decision" value={decision} onChange={e => { setDecision(e.target.value as typeof decision); setStatus('idle'); }}>
        <option value="">{q.choose}</option><option value="sobib">{q.ok}</option><option value="vajab parandust">{q.fix}</option>
      </select>
    </label>
    <label className="block">{q.comment}
      <textarea className={field} rows={4} data-testid="review-comment" value={comment} onChange={e => { setComment(e.target.value); setStatus('idle'); }} />
    </label>
    <Button disabled={!decision} onClick={() => {
      if (!decision) return;
      const next: ReviewNote = { kind: row.kind, id: row.id, version: row.version, decision, comment, updatedAt: new Date().toISOString() };
      const data = saveReviewNote(next);
      setStatus(data ? 'saved' : 'failed');
      if (data) setStored(next);
    }}>{q.save}</Button>
    {status !== 'idle' && <p role={status === 'failed' ? 'alert' : 'status'}>{q[status]}</p>}
  </Card>;
}

function CorruptNotesRecovery({ onRecovered }: { onRecovered: () => void }) {
  const { t } = useAppState();
  const q = t.reviewQueue;
  const [raw, setRaw] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  return <Card className="space-y-3">
    <p role="alert">{q.failed}</p>
    {raw === null ? <Button variant="secondary" onClick={() => {
      const value = readCorruptReviewNotes();
      if (value === null) { setFailed(true); return; }
      try {
        downloadText(value, 'eesti-b2-review-notes-corrupt.txt', 'text/plain;charset=utf-8');
        setRaw(value);
        setFailed(false);
      } catch { setFailed(true); }
    }}>{q.recover}</Button> : <div className="space-y-2" role="group" aria-label={q.recover}>
      <p>{q.recoverConfirm}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => {
          if (clearCorruptReviewNotes(raw)) onRecovered();
          else { setRaw(null); setFailed(true); }
        }}>{q.recoverClear}</Button>
        <Button variant="secondary" onClick={() => { setRaw(null); setFailed(false); }}>{q.recoverCancel}</Button>
      </div>
    </div>}
    {failed && <p role="alert">{q.recoverFailed}</p>}
  </Card>;
}

export function ReviewPage({ id, kind }: { id?: string; kind?: ReviewTarget['kind'] }) {
  const { t, lang } = useAppState();
  const q = t.reviewQueue;
  const [loaded, setLoaded] = useState(() => loadReviewNotes());
  const [unseen, setUnseen] = useState(false);
  const noteFor = (row: Row) => loaded.data.notes.find(n => reviewKey(n) === reviewKey(row));
  if (id) {
    const row = queue.find(r => r.id === id && r.kind === kind);
    if (!row) return <p>{q.noItem} <a href={href(ROUTES.review)}>{q.back}</a></p>;
    const ex = kind === 'exercise' ? reviewExercises.find(e => e.id === id) : undefined;
    const w = kind === 'writing' ? writingTasks.find(e => e.id === id) : undefined;
    return <article className="space-y-5">
      <a className="underline" href={href(ROUTES.review)}>{q.back}</a>
      <PageTitle lead={q.preview}>{row.title[lang]}</PageTitle>
      {loaded.failed && <CorruptNotesRecovery onRecovered={() => setLoaded(loadReviewNotes())} />}
      <NoteEditor row={row} note={noteFor(row)} />
      {ex && <>
        {ex.synthAudio && <Card className="space-y-2"><p>{q.audio}</p>{ex.synthAudio.script.map((line,i) => <p key={i} lang="et">{line.speaker}: {line.text}</p>)}</Card>}
        <ExercisePlayer exercise={ex} reviewMode />
      </>}
      {w && <Card className="space-y-3">
        <p lang="et">{w.situation}</p>
        <ul className="list-disc pl-5" lang="et">{w.points.map(p => <li key={p}>{p}</li>)}</ul>
        <p>{w.targetWords} · {w.minutes} min</p>
        {w.data && <div className="overflow-x-auto"><table className="w-full text-sm" lang="et"><caption>{w.data.title}</caption><thead><tr><th></th>{w.data.series.map(s => <th key={s}>{s}</th>)}</tr></thead><tbody>{w.data.rows.map(r => <tr key={r.label}><th scope="row" className="text-left">{r.label}</th>{r.values.map((v,i) => <td className="text-right p-1" key={i}>{v} {w.data!.unit}</td>)}</tr>)}</tbody></table><p>{w.data.note}</p></div>}
        <h2 className="font-semibold">{q.sample}</h2><p className="whitespace-pre-wrap" lang="et">{writingSamples[w.id]}</p>
      </Card>}
    </article>;
  }
  const visible = queue.filter(row => !unseen || reviewState(row, noteFor(row)) !== 'current');
  return <div className="space-y-5">
    <PageTitle lead={q.intro}>{q.title}</PageTitle>
    {loaded.failed && <CorruptNotesRecovery onRecovered={() => setLoaded(loadReviewNotes())} />}
    <Card className="space-y-3">
      <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={unseen} onChange={e => setUnseen(e.target.checked)} data-testid="review-unseen" />{q.unseenOnly}</label>
      <p className="font-semibold">{q.export}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={loaded.failed} onClick={() => downloadText(reviewMarkdown(loaded.data, queue), 'eesti-b2-review-notes.md', 'text/markdown;charset=utf-8')}>{q.markdown}</Button>
        <Button variant="secondary" disabled={loaded.failed} onClick={() => downloadText(JSON.stringify(loaded.data, null, 2), 'eesti-b2-review-notes.json')}>{q.json}</Button>
      </div>
    </Card>
    {visible.length === 0 && <p>{q.empty}</p>}
    {SKILLS.map(skill => {
      const rows = visible.filter(row => row.skill === skill);
      if (!rows.length) return null;
      return <section key={skill} className="space-y-2"><h2 className="font-semibold text-lg">{t.skills[skill]} ({rows.length})</h2>
        {rows.map(row => <Card key={reviewKey(row)} className="space-y-1">
          <a data-testid={'review-row-' + row.id} className="block break-words font-semibold text-brand-600 underline dark:text-sky-400 min-h-11" href={href(ROUTES.reviewItem(row.kind,row.id))}>{row.title[lang]}</a>
          <p className="text-xs break-all">{row.id} · {q.version} {row.version} · {q[row.status]}</p>
          <p className="text-sm">{q[reviewState(row, noteFor(row))]}{reviewState(row,noteFor(row)) === 'stale' && ' · ' + q.oldVersion + ' ' + noteFor(row)!.version}</p>
        </Card>)}
      </section>;
    })}
  </div>;
}
