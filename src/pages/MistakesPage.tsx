import { useMemo, useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { fmt, loc } from '../i18n';
import { getExercise, grammarName } from '../services/content';
import { isOutdated, isResolved } from '../services/storage/progress';
import { formatDate } from '../utils/date';
import { Badge, Card, PageTitle, cx } from '../components/ui';
import { SKILLS, type Skill } from '../types/content';

type StatusFilter = 'all' | 'open' | 'resolved';

const selectCls = 'min-h-11 rounded-lg border-2 border-slate-300 bg-white px-2 dark:border-slate-600 dark:bg-slate-900';

export function MistakesPage() {
  const { t, lang, state } = useAppState();
  const [skill, setSkill] = useState<Skill | 'all'>('all');
  const [grammar, setGrammar] = useState<string>('all');
  const [status, setStatus] = useState<StatusFilter>('open');

  const all = useMemo(
    () => Object.values(state.mistakes).sort((a, b) => b.lastWrongAt.localeCompare(a.lastWrongAt)),
    [state.mistakes],
  );
  const grammarIds = useMemo(() => [...new Set(all.flatMap((m) => m.grammar))], [all]);
  const filtered = all.filter(
    (m) =>
      (skill === 'all' || m.skill === skill) &&
      (grammar === 'all' || m.grammar.includes(grammar)) &&
      (status === 'all' || (status === 'resolved' ? isResolved(m) : !isResolved(m))),
  );
  const openCount = all.filter((m) => !isResolved(m)).length;

  return (
    <div className="space-y-6">
      <PageTitle lead={t.mistakes.intro}>{t.mistakes.title}</PageTitle>
      {all.length === 0 ? (
        <Card>
          <p data-testid="mistakes-empty">{t.mistakes.empty}</p>
        </Card>
      ) : (
        <>
          <p className="font-medium" data-testid="mistakes-count">{fmt(t.mistakes.count, { total: all.length, open: openCount })}</p>
          <div className="flex flex-wrap gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t.mistakes.filterStatus}
              <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
                <option value="open">{t.mistakes.open}</option>
                <option value="resolved">{t.mistakes.resolved}</option>
                <option value="all">{t.mistakes.all}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t.mistakes.filterSkill}
              <select className={selectCls} value={skill} onChange={(e) => setSkill(e.target.value as Skill | 'all')}>
                <option value="all">{t.mistakes.all}</option>
                {SKILLS.map((s) => (
                  <option key={s} value={s}>{t.skills[s]}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t.mistakes.filterGrammar}
              <select className={selectCls} value={grammar} onChange={(e) => setGrammar(e.target.value)}>
                <option value="all">{t.mistakes.all}</option>
                {grammarIds.map((g) => {
                  const name = grammarName(g);
                  return <option key={g} value={g}>{name ? loc(name, lang) : g}</option>;
                })}
              </select>
            </label>
          </div>
          <ul className="space-y-3" data-testid="mistakes-list">
            {filtered.map((m) => {
              const ex = getExercise(m.exerciseId);
              const resolved = isResolved(m);
              // The stored answer belongs to an older or removed exercise: never present it as current.
              const outdated = isOutdated(m, ex?.version);
              const historical = outdated || !ex;
              return (
                <li key={m.id}>
                  <Card className={cx('space-y-2 border-l-4', resolved ? 'border-l-green-600' : 'border-l-red-600')}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={resolved ? 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100' : 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100'}>
                        {resolved ? t.mistakes.resolved : t.mistakes.open}
                      </Badge>
                      <Badge>{t.skills[m.skill]}</Badge>
                      <span className="text-sm text-slate-600 dark:text-slate-400">{ex ? ex.title.et : m.exerciseId}</span>
                    </div>
                    {!ex && (
                      <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100" data-testid="mistake-removed">
                        {t.mistakes.removed}
                      </p>
                    )}
                    {outdated && (
                      <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100" data-testid="mistake-outdated">
                        {t.mistakes.outdated}
                      </p>
                    )}
                    <p className="font-medium" lang="et">{m.context}</p>
                    <dl className="grid gap-1 text-sm sm:grid-cols-[10rem_1fr]">
                      <dt>{t.exercise.yourAnswer}</dt>
                      <dd lang="et" className="text-red-800 line-through dark:text-red-300">{m.given}</dd>
                      <dt>{historical ? t.mistakes.expectedOld : t.exercise.correctAnswer}</dt>
                      <dd lang="et" className={historical ? 'text-slate-600 dark:text-slate-400' : 'font-semibold'} data-testid="mistake-expected">{m.expected.join(' / ')}</dd>
                      <dt>{t.mistakes.lastWrong}</dt>
                      <dd>{formatDate(m.lastWrongAt, lang)} · {fmt(t.mistakes.wrongTimes, { count: m.wrongCount })}</dd>
                    </dl>
                    {ex && (
                      <a href={href(ROUTES.exercise(ex.id))} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">
                        {t.mistakes.practiceAgain}
                      </a>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
