import { useState, type ComponentType } from 'react';
import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { loc, fmt } from '../i18n';
import { Card, Button, LinkButton, PageTitle } from '../components/ui';
import { exerciseViews } from '../exercises/registry';
import type { ExerciseViewProps } from '../exercises/types';
import type { Responses } from '../engine/evaluate';
import { diagnosticTasks, diagnosticScores, finishDiagnostic, loadDiagnostics, saveDiagnostic, type DiagnosticRun } from '../services/storage/diagnostic';

export function DiagnosticPage() {
  const { t, lang, state } = useAppState();
  const [history, setHistory] = useState<DiagnosticRun[]>(() => { try { return loadDiagnostics(); } catch { return []; } });
  const [started, setStarted] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, Responses>>({});
  const [error, setError] = useState(false);
  const [tasks] = useState(() => { try { return diagnosticTasks(); } catch { return []; } });
  const begin = () => { setAnswers({}); setStarted(Date.now()); setError(false); };
  const finish = () => {
    if (started === null || !window.confirm(t.exam.confirm)) return;
    try {
      const run = finishDiagnostic(tasks, answers, started);
      saveDiagnostic(run);
      setHistory(h => [...h, run]); setStarted(null); setError(false);
    } catch { setError(true); }
  };
  return <article className="space-y-6">
    <PageTitle lead={t.diagnostic.intro}>{t.diagnostic.title}</PageTitle>
    <p className="text-sm text-slate-600 dark:text-slate-400">{t.diagnostic.note}</p><p className="text-sm text-slate-600 dark:text-slate-400">{t.diagnostic.coverage}</p>
    {error && <p role="alert">{t.exam.error}</p>}
    {!tasks.length ? <p role="alert">{t.exam.error}</p> : started === null ? <>
      {history.length > 0 && <Card>
        <h2 className="text-lg font-semibold">{t.diagnostic.result}</h2>
        <ul data-testid="diagnostic-result">{diagnosticScores(history, state.firstAttempts ?? state.attempts).map(s => <li key={s.id}>{t.diagnostic.topics[s.topic]}: {s.percent === null ? '—' : s.percent + '%'} ({s.correct}/{s.answers}) {s.percent !== null && s.percent < 70 ? t.diagnostic.weak : ''}</li>)}</ul>
        <h2 className="text-lg font-semibold">{t.diagnostic.history}</h2>
        <ul data-testid="diagnostic-history">{history.map(r => <li key={r.startedAt}>{new Date(r.completedAt).toLocaleString(lang)} · {fmt(t.diagnostic.run, { count: r.records.reduce((n,a) => n+a.correct,0), total: r.records.reduce((n,a) => n+a.total-(a.unverified ?? 0),0) })}</li>)}</ul>
        <LinkButton href={href(ROUTES.training)}>{t.nav.training}</LinkButton>
      </Card>}
      <Button onClick={begin}>{history.length ? t.exam.again : t.diagnostic.start}</Button>
    </> : <>
      {tasks.map((exercise,index) => {
        const View = exerciseViews[exercise.type] as ComponentType<ExerciseViewProps<typeof exercise.type>>;
        return <Card key={started + ':' + exercise.id} className="space-y-4">
          <h2 className="text-lg font-semibold">{index+1}. {loc(exercise.title,lang)}</h2>
          <p>{loc(exercise.instruction,lang)}</p>
          {exercise.passage && <div lang="et" className="space-y-3"><h3>{exercise.passage.title}</h3>{exercise.passage.paragraphs.map((p,i) => <p key={i}>{p}</p>)}</div>}
          <View exercise={exercise as never} responses={answers[exercise.id] ?? {}} onChange={(key,value) => setAnswers(a => ({...a,[exercise.id]: {...a[exercise.id],[key]:value}}))} checked={false} results={null} seed={started % 2147483647} />
        </Card>;
      })}
      <Button onClick={finish}>{t.exam.finish}</Button>
    </>}
  </article>;
}
