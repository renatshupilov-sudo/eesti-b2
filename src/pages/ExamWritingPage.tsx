import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { fmt, loc } from '../i18n';
import { Card, Button, PageTitle } from '../components/ui';
import { getWritingTask, countWords, criteriaFor } from '../services/content/writingTasks';
import { writingSamples } from '../services/exam/writingSamples';
import { BACKUP_KEY } from '../services/storage/storage';
import { WRITING_SESSION_KEY, preserveUnrestorableWriting, startWriting, updateDraft, saveWriting, loadWriting, recordWriting, writingHistory, isExpired, remainingMs, submit, type WritingSession } from '../services/exam/writingSession';

export function ExamWritingPage() {
  const { t, lang } = useAppState();
  const [session, setSession] = useState<WritingSession | null>(() => { try { return loadWriting(); } catch { return null; } });
  const current = useRef(session);
  const [now, setNow] = useState(Date.now);
  const [failed, setFailed] = useState(false);
  const [unrestorable, setUnrestorable] = useState(() => {
    try { return session === null && localStorage.getItem(WRITING_SESSION_KEY) !== null; } catch { return false; }
  });
  function persist(next: WritingSession) {
    const finishing = next.submittedAt !== null && current.current?.submittedAt === null;
    try {
      saveWriting(next);
    } catch {
      setFailed(true);
      // A submit that is not stored must not show results: keep the attempt open so the
      // learner can press "finish" again (an expired timer retries on every tick).
      if (finishing) return;
      // An unsaved answer stays visible (with the alert) so typing is never swallowed.
      current.current = next;
      setSession(next);
      return;
    }
    current.current = next;
    setSession(next);
    try {
      if (next.submittedAt !== null) recordWriting(next);
      setFailed(false);
    } catch { setFailed(true); }
  }
  useEffect(() => {
    if (current.current?.submittedAt != null) persist(current.current);
    const tick = () => {
      const time = Date.now();
      setNow(time);
      const s = current.current;
      if (s && s.submittedAt === null && isExpired(s, time)) persist(submit(s, time));
    };
    tick();
    const timer = window.setInterval(tick, 250);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const begin = () => {
    try {
      const s = startWriting(Date.now(), current.current?.taskIds, writingHistory().map(r => ({ startedAt: r.startedAt, taskIds: r.tasks.map(task => task.id) })));
      if (current.current === null && localStorage.getItem(WRITING_SESSION_KEY) !== null) {
        if (!window.confirm(t.exam.writingRecoverConfirm)) return;
        preserveUnrestorableWriting(localStorage, BACKUP_KEY);
      }
      // Commit the new attempt before exposing it in the UI.
      saveWriting(s);
      current.current = s;
      setSession(s);
      setUnrestorable(false);
      setNow(s.startedAt);
      setFailed(false);
    } catch { setFailed(true); }
  };
  const done = session !== null && session.submittedAt !== null;
  const seconds = session ? Math.ceil(remainingMs(session, now) / 1000) : 4800;
  return <article className="space-y-6">
    <PageTitle lead={t.exam.writingIntro}>{t.exam.writingTitle}</PageTitle>
    <p>{t.exam.note} {t.exam.writingNoScore}</p>
    {failed && <p role="alert">{t.exam.error}</p>}
    {unrestorable && !session && <p role="alert">{t.exam.writingRecoverNote}</p>}
    {!session ? <Button onClick={begin}>{t.exam.start}</Button> : <>
      <div className="sticky top-14 z-20 rounded-lg bg-white p-3 shadow dark:bg-slate-900">
        {t.exam.time}: <span data-testid="exam-timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      {done && <section data-testid="writing-exam-complete"><h2>{t.writing.selfCheck}</h2><p>{t.exam.writingNoScore}</p><h3 className="mt-3 font-semibold">{t.exam.selectedTasks}</h3><ol data-testid="exam-selected-tasks" className="list-decimal pl-6">{session.taskIds.map(id => <li key={id} className="break-words">{getWritingTask(id) ? loc(getWritingTask(id)!.title, lang) : id} <span className="text-xs break-all">({id})</span></li>)}</ol></section>}
      {session.taskIds.map((id, index) => {
        const task = getWritingTask(id);
        if (!task) return null;
        const text = session.drafts[id] ?? '';
        const criteria = criteriaFor(task.kind);
        return <Card key={session.startedAt + ':' + id} className="space-y-4">
          <h2 className="text-xl font-semibold">{index + 1}. {loc(task.title, lang)}</h2>
          <p>{fmt(t.writing.target, { n: task.targetWords })}</p>
          <p lang="et">{task.situation}</p>
          <ul className="list-disc pl-6" lang="et">{task.points.map(p => <li key={p}>{p}</li>)}</ul>
          {task.data && <div className="overflow-x-auto"><table className="w-full text-left" lang="et">
            <caption>{task.data.title}</caption><thead><tr><th scope="col"></th>{task.data.series.map(s => <th key={s} scope="col">{s}</th>)}</tr></thead>
            <tbody>{task.data.rows.map(r => <tr key={r.label}><th scope="row">{r.label}</th>{r.values.map((v,i) => <td key={i}>{v} {task.data!.unit}</td>)}</tr>)}</tbody>
          </table><p>{task.data.note}</p></div>}
          <label htmlFor={'exam-' + id}>{t.writing.editorLabel}</label>
          <textarea id={'exam-' + id} data-testid="exam-writing-text" rows={12} lang="et" spellCheck={false} readOnly={done}
            className="w-full rounded-lg border p-3 dark:bg-slate-900" value={text}
            onChange={e => { if (current.current) persist(updateDraft(current.current, id, e.target.value)); }} />
          <p data-testid="exam-writing-count">{fmt(t.writing.words, { count: countWords(text) })}</p>
          {done && <section data-testid="exam-writing-review" className="space-y-3">
            <h3>{t.writing.selfCheck}</h3>
            <ul>{[...task.points, ...criteria.task.map(c => t.writing.criteria[c]), ...criteria.language.map(c => t.writing.criteria[c])].map((p,i) => <li key={i}><label><input type="checkbox" className="mr-2" />{p}</label></li>)}</ul>
            {writingSamples[id] && <details data-testid="exam-writing-sample"><summary>{t.exam.writingSample}</summary><p className="whitespace-pre-wrap" lang="et">{writingSamples[id]}</p></details>}
          </section>}
        </Card>;
      })}
      {done ? <Button onClick={begin}>{t.exam.again}</Button> : <Button onClick={() => { if (current.current && window.confirm(t.exam.confirm)) persist(submit(current.current)); }}>{t.exam.finish}</Button>}
    </>}
  </article>;
}
