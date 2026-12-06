import { splitAttempts } from '../services/storage/firstAttempts';
import { writingHistory } from '../services/exam/writingSession';
import { examHistory } from '../services/exam/history';
import { useAppState } from '../hooks/useAppState';
import { fmt, loc } from '../i18n';
import { getExercise, grammarName, topicName } from '../services/content';
import { attemptAccuracy, overallStats, problemCategories, statsByGrammar, statsBySkill } from '../services/storage/stats';
import { Card, LinkButton, PageTitle } from '../components/ui';
import { formatDate, formatDay } from '../utils/date';
import { href, ROUTES } from '../hooks/useHashRoute';
import { loadDictionary } from '../services/storage/dictionary';
import { grammarTrend, weeklyTrend, type Trend } from '../services/storage/training';

function Stat({ label, value, testId }: { label: string; value: string | number; testId?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-600 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold" data-testid={testId}>{value}</p>
    </div>
  );
}

export function ProgressPage() {
  const { t, lang, state } = useAppState();
  const overall = overallStats(state.attempts);
  const accuracy = attemptAccuracy(state.attempts, state.firstAttempts);
  const first = state.firstAttempts ?? splitAttempts(state.attempts).first;
  const exams = examHistory();
  const listening = examHistory('kuulamine');
  const writing = writingHistory();
  const examCard = <Card><h2>{t.exam.history}</h2><p>{t.exam.note}</p><ul>{exams.map(e => <li key={e.startedAt}>{new Date(e.submittedAt).toLocaleString(lang)} · {e.correct}/{e.total}</li>)}</ul><h2>{t.exam.listeningHistory}</h2><ul>{listening.map(e => <li key={e.startedAt}>{new Date(e.submittedAt).toLocaleString(lang)} · {e.correct}/{e.total}</li>)}</ul><h2>{t.exam.writingHistory}</h2><p>{t.exam.writingNoScore}</p><ul>{writing.map(e => <li key={e.startedAt}>{new Date(e.submittedAt).toLocaleString(lang)} · {e.tasks.map(task => fmt(t.writing.words, { count: task.words })).join(' / ')}</li>)}</ul></Card>;

  if (state.attempts.length === 0) {
    return (
      <div className="space-y-6">
        <PageTitle lead={t.progress.intro}>{t.progress.title}</PageTitle>
        <Card><p data-testid="progress-empty">{t.progress.empty}</p></Card>
        {examCard}
      </div>
    );
  }

  const bySkill = [...statsBySkill(first)];
  const byGrammar = [...statsByGrammar(first)];
  const problems = problemCategories(Object.values(state.mistakes));
  const weeks = weeklyTrend(first);
  const words = loadDictionary().ids.length;
  const trendLabel = (tr: Trend) =>
    tr === 'up' ? `↑ ${t.progress.trendUp}` : tr === 'down' ? `↓ ${t.progress.trendDown}` : tr === 'same' ? `= ${t.progress.trendSame}` : t.progress.trendNone;
  const nameOf = (id: string) => {
    const n = id.startsWith('topic:') ? topicName(id.slice(6)) : grammarName(id);
    return n ? loc(n, lang) : id;
  };

  return (
    <div className="space-y-8">
      <PageTitle lead={t.progress.intro}>{t.progress.title}</PageTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t.progress.attempts} value={overall.attempts} testId="stat-attempts" />
        <Stat label={t.progress.uniqueExercises} value={overall.uniqueExercises} />
        <Stat label={t.progress.correct} value={`${accuracy.first.correct} / ${accuracy.first.answers}`} testId="stat-correct" />
        <Stat label={t.progress.firstAccuracy} value={accuracy.first.percent === null ? '—' : `${accuracy.first.percent}%`} testId="first-accuracy" />
        <Stat label={t.progress.repeatAccuracy} value={accuracy.repeats.percent === null ? '—' : `${accuracy.repeats.percent}%`} testId="repeat-accuracy" />
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">{t.progress.firstNote}</p>
      <p className="text-sm text-slate-600 dark:text-slate-400" data-testid="stat-words">{t.progress.wordsSaved}: {words}</p>
      {state.attempts.some((a) => (a.unverified ?? 0) > 0) && <p className="text-sm text-sky-800 dark:text-sky-300">{t.progress.unverifiedNote}</p>}
      <LinkButton href={href(ROUTES.training)}>{t.progress.toTraining}</LinkButton>

      <Card>
        <h2 className="mb-1 text-lg font-semibold">{t.progress.weekly}</h2>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">{t.progress.weeklyNote}</p>
        <table className="w-full text-sm" data-testid="weekly-table">
          <thead className="sr-only">
            <tr><th scope="col">{t.progress.weekOf}</th><th scope="col">{t.progress.correct}</th><th scope="col">{t.progress.successRate}</th></tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week} className="border-b border-slate-100 dark:border-slate-800">
                <th scope="row" className="w-28 py-2 text-left font-medium">{formatDay(w.week, lang)}</th>
                <td className="py-2">
                  {w.answers === 0 ? (
                    <span className="text-slate-500 dark:text-slate-400">{t.progress.noAnswers}</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="h-2 flex-1 rounded bg-slate-100 dark:bg-slate-800" aria-hidden="true">
                        <span className="block h-2 rounded bg-brand-600" style={{ width: `${w.percent ?? 0}%` }} />
                      </span>
                      <span className="w-14 text-right">{w.correct}/{w.answers}</span>
                    </span>
                  )}
                </td>
                <td className="w-16 py-2 text-right font-semibold">{w.percent === null ? '—' : `${w.percent}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t.progress.bySkill}</h2>
          <Table rows={bySkill.map(([k, v]) => [t.skills[k], v.correct, v.answers, v.percent])} />
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t.progress.byGrammar}</h2>
          <Table rows={byGrammar.map(([k, v]) => [nameOf(k), v.correct, v.answers, v.percent])} trends={byGrammar.map(([k]) => trendLabel(grammarTrend(first, k).trend))} />
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{t.progress.trendNote}</p>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{t.progress.topicHistoryNote}</p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">{t.progress.problems}</h2>
        {problems.length === 0 ? (
          <p>{t.progress.noProblems}</p>
        ) : (
          <ul className="space-y-1">
            {problems.map((p) => (
              <li key={p.id} className="flex justify-between gap-4 border-b border-slate-100 py-1 dark:border-slate-800">
                <span>{nameOf(p.id)}</span>
                <span className="font-semibold">{p.open}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">{t.progress.history}</h2>
        <ul className="space-y-1 text-sm">
          {[...state.attempts].reverse().slice(0, 20).map((a, i) => (
            <li key={`${a.date}-${i}`} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1 dark:border-slate-800">
              <span lang="et">{getExercise(a.exerciseId)?.title.et ?? a.exerciseId}</span>
              <span className="text-slate-600 dark:text-slate-400">
                {a.firstAttempt === false ? t.progress.repeatAttempt : t.progress.firstAttempt} · {a.correct}/{a.total - (a.unverified ?? 0)} · {formatDate(a.date, lang)}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {examCard}
      <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">{t.progress.readinessNote}</p>
    </div>
  );
}

function Table({ rows, trends }: { rows: [string, number, number, number | null][]; trends?: string[] }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(([name, correct, total, percent], i) => (
          <tr key={name} className="border-b border-slate-100 dark:border-slate-800">
            <th scope="row" className="py-2 text-left font-medium">{name}</th>
            <td className="py-2 text-right">{correct}/{total}</td>
            <td className="w-16 py-2 text-right font-semibold">{percent === null ? '—' : `${percent}%`}</td>
            {trends && <td className="w-32 py-2 pl-2 text-right text-xs text-slate-600 dark:text-slate-400">{trends[i]}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
