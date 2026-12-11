import { SynthListening } from '../components/SynthListening';
import { BACKUP_KEY } from '../services/storage/storage';
import { duration, sessionKey, preserveUnrestorableSession, type ExamMode } from '../services/exam/session';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useAppState } from '../hooks/useAppState';
import { assemble } from '../services/exam/session';
import { exercises } from '../services/content';
import { answer, isExpired, load, remainingMs, save, start, submit, type ExamSession } from '../services/exam/session';
import { evaluateExercise, paragraphLabel, summarize } from '../engine/evaluate';
import { exerciseViews } from '../exercises/registry';
import type { ExerciseViewProps } from '../exercises/types';
import { Card, Button, PageTitle } from '../components/ui';
import { Explanations, ResultSummary } from '../components/ResultPanel';
import { fmt, loc } from '../i18n';
import { recordExam, examResults, examHistory } from '../services/exam/history';

export function ExamPage({ mode = 'lugemine' }: { mode?: ExamMode }) {
  const { t, lang } = useAppState();
  const [session, setSession] = useState<ExamSession | null>(() => { try { return load(localStorage, Date.now(), mode); } catch { return null; } });
  const current = useRef(session);
  const [now, setNow] = useState(Date.now);
  const [failed, setFailed] = useState(false);
  const [unrestorable, setUnrestorable] = useState(() => {
    try { return session === null && localStorage.getItem(sessionKey(mode)) !== null; } catch { return false; }
  });
  function persist(next: ExamSession) {
    const finishing = next.submittedAt !== null && current.current?.submittedAt === null;
    try {
      save(next);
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
      if (next.submittedAt !== null) recordExam(next);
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
      const history = examHistory(mode).flatMap(r => r.taskIds ? [{ startedAt: r.startedAt, taskIds: r.taskIds }] : []);
      const previous = current.current?.tasks.map(e => e.id) ?? [];
      const s = start(exercises, Date.now(), previous, mode, history);
      if (current.current === null && localStorage.getItem(sessionKey(mode)) !== null) {
        if (!window.confirm(t.exam.recoverConfirm)) return;
        preserveUnrestorableSession(localStorage, mode, BACKUP_KEY);
      }
      // Commit the new attempt before exposing it in the UI. A failed storage write
      // must not replace the visible/retryable previous attempt.
      save(s);
      current.current = s;
      setSession(s);
      setUnrestorable(false);
      setNow(s.startedAt);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  const done = session !== null && session.submittedAt !== null;
  const seconds = session ? Math.ceil(remainingMs(session, now) / 1000) : duration(mode) / 1000;
  const results = done && session ? examResults(session) : null;
  let count = 0;
  try { count = (session?.tasks ?? assemble(exercises, [], mode)).reduce((n,e) => n + evaluateExercise(e, {}).length, 0); } catch { /* unavailable */ }
  return <article className="space-y-6">
    <PageTitle lead={fmt(mode === 'kuulamine' ? t.exam.listeningIntro : t.exam.intro, { count })}>{mode === 'kuulamine' ? t.exam.listeningTitle : t.exam.title}</PageTitle>
    <p>{t.exam.note}</p>
    {mode === 'kuulamine' && <p>{t.exam.listeningPlayback}</p>}
    {failed && <p role="alert">{t.exam.error}</p>}
    {unrestorable && !session && <p role="alert">{t.exam.recoverNote}</p>}
    {!session ? <Button onClick={begin}>{t.exam.start}</Button> : <>
      <div className="sticky top-14 z-20 rounded-lg bg-white p-3 shadow dark:bg-slate-900">
        <span>{t.exam.time}: </span><span data-testid="exam-timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      {results && <section data-testid="exam-results"><h2>{t.exam.done}</h2><ResultSummary summary={summarize(results)} /><h3 className="mt-3 font-semibold">{t.exam.selectedTasks}</h3><ol data-testid="exam-selected-tasks" className="list-decimal pl-6">{session.tasks.map(e => <li key={e.id} className="break-words">{loc(e.title, lang)} <span className="text-xs break-all">({e.id})</span></li>)}</ol></section>}
      {session.tasks.map((exercise, index) => {
        const responses = Object.fromEntries(Object.entries(session.answers).filter(([k]) => k.startsWith(exercise.id + '/')).map(([k,v]) => [k.slice(exercise.id.length + 1),v]));
        const evaluated = done ? evaluateExercise(exercise, responses) : null;
        const View = exerciseViews[exercise.type] as ComponentType<ExerciseViewProps<typeof exercise.type>>;
        return <Card key={exercise.id} className="space-y-4">
          <h2 className="text-xl font-semibold">{index + 1}. {loc(exercise.title, lang)}</h2>
          <p>{loc(exercise.instruction, lang)}</p>
          {mode === 'kuulamine' && exercise.synthAudio && <SynthListening audio={exercise.synthAudio} checked={done} source={exercise.source} />}
          {exercise.passage && (mode === 'lugemine' || done) && <div lang="et" className="space-y-3"><h3>{exercise.passage.title}</h3>{exercise.passage.paragraphs.map((p,i) => <p key={i}>{exercise.type === 'paragraph-match' && <strong>{paragraphLabel(i+1)} </strong>}{p}</p>)}</div>}
          <View exercise={exercise as never} responses={responses} onChange={(key,value) => {
            const s = current.current;
            if (s) persist(answer(s, exercise.id + '/' + key, value ?? ''));
          }} checked={done} results={evaluated ? new Map(evaluated.map(r => [r.key,r])) : null} seed={session.startedAt % 2147483647} />
          {evaluated && <Explanations results={evaluated} />}
        </Card>;
      })}
      {done ? <Button onClick={begin}>{t.exam.again}</Button> : <Button onClick={() => { if (current.current && window.confirm(t.exam.confirm)) persist(submit(current.current)); }}>{t.exam.finish}</Button>}
    </>}
  </article>;
}
