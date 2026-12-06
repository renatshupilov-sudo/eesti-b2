import { loadDiagnostics, diagnosticWeak, type DiagnosticTopic } from '../services/storage/diagnostic';
import { attemptAccuracy } from '../services/storage/stats';
import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { fmt, loc } from '../i18n';
import { exercises, getExercise, grammarName } from '../services/content';
import { grammarLessons } from '../services/content/grammarLessons';
import { trainingPlan, weakCategories, WEAK_PERCENT, type PlanItem } from '../services/storage/training';
import { Card, LinkButton, PageTitle } from '../components/ui';

/** Personal training: a plan built from the learner's own open mistakes and weak grammar topics. */
export function TrainingPage() {
  const { t, lang, state } = useAppState();
  const accuracy = attemptAccuracy(state.attempts, state.firstAttempts);
  const mistakes = Object.values(state.mistakes);
  let diagnosticTopics: DiagnosticTopic[] = [];
  try { diagnosticTopics = diagnosticWeak(loadDiagnostics(), state.firstAttempts ?? state.attempts); } catch { /* unavailable */ }
  const plan = trainingPlan(state.attempts, mistakes, exercises, 6, state.firstAttempts, diagnosticTopics);
  const weak = weakCategories(state.firstAttempts ?? state.attempts, mistakes);
  const nameOf = (id: string) => {
    const n = grammarName(id);
    return n ? loc(n, lang) : id;
  };
  const reason = (p: PlanItem) =>
    p.reason === 'diagnostic' ? fmt(t.diagnostic.reason, { topic: t.diagnostic.topics[p.grammar as DiagnosticTopic] }) : p.reason === 'open-mistakes'
      ? fmt(t.training.reasonOpen, { count: p.open })
      : fmt(p.reason === 'new-in-grammar' ? t.training.reasonNew : t.training.reasonWeak, { grammar: nameOf(p.grammar ?? '') });

  return (
    <div className="space-y-8">
      <PageTitle lead={t.training.intro}>{t.training.title}</PageTitle>
      <Card><p className="text-sm text-slate-600 dark:text-slate-400">{t.progress.firstNote}</p><p>{t.progress.firstAccuracy}: <strong data-testid="first-accuracy">{accuracy.first.percent === null ? '—' : `${accuracy.first.percent}%`}</strong></p><p>{t.progress.repeatAccuracy}: <strong data-testid="repeat-accuracy">{accuracy.repeats.percent === null ? '—' : `${accuracy.repeats.percent}%`}</strong></p></Card>

      <Card><p>{t.diagnostic.note}</p><LinkButton href={href(ROUTES.diagnostic)}>{t.diagnostic.title}</LinkButton></Card>
      <section aria-labelledby="training-plan-title">
        <h2 id="training-plan-title" className="mb-3 text-xl font-semibold">{t.training.planTitle}</h2>
        {state.attempts.length === 0 && plan.length === 0 ? (
          <Card><p data-testid="training-empty">{t.training.empty}</p></Card>
        ) : plan.length === 0 ? (
          <Card><p data-testid="training-all-done">{t.training.allDone}</p></Card>
        ) : (
          <ol className="space-y-3" data-testid="training-plan">
            {plan.map((p, i) => {
              const ex = getExercise(p.exerciseId);
              if (!ex) return null;
              return (
                <li key={p.exerciseId}>
                  <Card className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white" aria-hidden="true">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="font-semibold" lang="et">{ex.title.et}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-400" data-testid={`plan-reason-${p.exerciseId}`}>
                          {t.skills[ex.skill]} · {reason(p)}
                        </p>
                      </div>
                    </div>
                    <LinkButton href={href(ROUTES.exercise(ex.id))}>{t.training.start}</LinkButton>
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {weak.length > 0 && (
        <section aria-labelledby="training-weak-title">
          <h2 id="training-weak-title" className="mb-1 text-xl font-semibold">{t.training.weakTitle}</h2>
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">{fmt(t.training.weakNote, { percent: WEAK_PERCENT })}</p>
          <ul className="space-y-2" data-testid="training-weak">
            {weak.map((g) => {
              const lesson = grammarLessons.find((l) => l.id === g);
              return (
                <li key={g} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <p className="font-medium">{nameOf(g)}</p>
                  {lesson && (
                    <a className="text-sm text-brand-600 underline dark:text-sky-400" href={href(ROUTES.grammatika)}>
                      {fmt(t.training.lesson, { title: loc(lesson.title, lang) })}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Card className="space-y-2">
        <h2 className="text-lg font-semibold">{t.training.howTitle}</h2>
        <ul className="list-disc space-y-1 pl-5">
          {t.training.how.map((s, i) => <li key={i}>{s}</li>)}
        </ul>
      </Card>
    </div>
  );
}
