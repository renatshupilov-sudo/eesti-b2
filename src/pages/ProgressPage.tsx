import { useAppState } from '../hooks/useAppState';
import { loc } from '../i18n';
import { getExercise, grammarName, topicName } from '../services/content';
import { overallStats, problemCategories, statsByGrammar, statsBySkill } from '../services/storage/stats';
import { Card, PageTitle } from '../components/ui';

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
  const dateFmt = new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'et-EE', { dateStyle: 'medium', timeStyle: 'short' });

  if (state.attempts.length === 0) {
    return (
      <div className="space-y-6">
        <PageTitle lead={t.progress.intro}>{t.progress.title}</PageTitle>
        <Card><p data-testid="progress-empty">{t.progress.empty}</p></Card>
      </div>
    );
  }

  const bySkill = [...statsBySkill(state.attempts)];
  const byGrammar = [...statsByGrammar(state.attempts)];
  const problems = problemCategories(Object.values(state.mistakes));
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
        <Stat label={t.progress.correct} value={`${overall.correct} / ${overall.answers}`} testId="stat-correct" />
        <Stat label={t.progress.successRate} value={overall.percent === null ? '—' : `${overall.percent}%`} />
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">{t.progress.wordsLearned}: — ({t.progress.wordsLearnedNote})</p>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t.progress.bySkill}</h2>
          <Table rows={bySkill.map(([k, v]) => [t.skills[k], v.correct, v.answers, v.percent])} />
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t.progress.byGrammar}</h2>
          <Table rows={byGrammar.map(([k, v]) => [nameOf(k), v.correct, v.answers, v.percent])} />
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
                {a.correct}/{a.total} · {dateFmt.format(new Date(a.date))}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">{t.progress.readinessNote}</p>
    </div>
  );
}

function Table({ rows }: { rows: [string, number, number, number | null][] }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(([name, correct, total, percent]) => (
          <tr key={name} className="border-b border-slate-100 dark:border-slate-800">
            <th scope="row" className="py-2 text-left font-medium">{name}</th>
            <td className="py-2 text-right">{correct}/{total}</td>
            <td className="w-16 py-2 text-right font-semibold">{percent ?? '—'}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
