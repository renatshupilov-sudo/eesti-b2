import type { SlotResult, Summary } from '../engine/evaluate';
import { useAppState } from '../hooks/useAppState';
import { fmt, loc } from '../i18n';
import { referenceLink } from '../services/links';
import { ExternalLink, cx } from './ui';
import { statusClasses, statusMark } from '../exercises/types';

export function ResultSummary({ summary }: { summary: Summary }) {
  const { t } = useAppState();
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-700 dark:bg-slate-800">
      <p className="text-lg font-bold" data-testid="result-line">
        {fmt(t.exercise.resultLine, { correct: summary.correct, total: summary.assessed, percent: summary.percent })}
      </p>
      {summary.unverified > 0 && <p className="text-sm" data-testid="unverified-count">{fmt(t.exercise.unverifiedLine, { count: summary.unverified })}</p>}
      {summary.unanswered > 0 && <p className="text-sm">{fmt(t.exercise.unansweredLine, { count: summary.unanswered })}</p>}
      {summary.total > 0 && summary.unverified === 0 && summary.correct === summary.total && <p className="mt-1 text-green-800 dark:text-green-300">{t.exercise.allCorrect}</p>}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true">
        <div className="h-full bg-green-600" style={{ width: `${summary.percent}%` }} />
      </div>
    </div>
  );
}

/** Explanations for wrong and unanswered slots. */
export function Explanations({ results, includeCorrect = false }: { results: readonly SlotResult[]; includeCorrect?: boolean }) {
  const { t, lang } = useAppState();
  const other = lang === 'et' ? 'ru' : 'et';
  const toExplain = results.filter((r) => includeCorrect || r.status !== 'correct');
  if (toExplain.length === 0) return null;
  return (
    <ul className="space-y-3" data-testid="explanations">
      {toExplain.map((r) => (
        <li key={r.key} className={cx('rounded-xl border-l-4 border p-4', statusClasses(r.status))}>
          <p className="font-semibold">
            <span aria-hidden="true">{statusMark(r.status)} </span>
            {t.exercise[r.status]}: <span lang="et">{r.context}</span>
          </p>
          <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-[10rem_1fr]">
            {r.given && (
              <>
                <dt className="font-medium">{t.exercise.yourAnswer}</dt>
                <dd lang="et">{r.given}</dd>
              </>
            )}
            <dt className="font-medium">{t.exercise.correctAnswer}</dt>
            <dd lang="et" className="font-semibold">{r.expected[0]}</dd>
            {r.expected.length > 1 && (
              <>
                <dt className="font-medium">{t.exercise.alsoAccepted}</dt>
                <dd lang="et">{r.expected.slice(1).join('; ')}</dd>
              </>
            )}
          </dl>
          {r.status === 'unverified' && <p className="mt-2 text-sm font-medium">{t.exercise.unverifiedNote}</p>}
          <p className="mt-2 text-sm text-slate-800 dark:text-slate-200" lang={lang}>
            <span className="font-medium">{t.exercise.explanation}: </span>
            {loc(r.explanation, lang)}
          </p>
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-slate-600 dark:text-slate-400">{t.exercise.showOtherLang}</summary>
            <p lang={other} className="mt-1">{loc(r.explanation, other)}</p>
          </details>
          {r.example && (
            <p className="mt-1 text-sm" lang="et">
              <span className="font-medium">{t.exercise.example}: </span>
              {r.example}
            </p>
          )}
          {r.references && r.references.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
              <span className="font-medium">{t.exercise.references}:</span>
              {r.references.map((ref) => {
                const link = referenceLink(ref);
                return (
                  <ExternalLink key={link.url} href={link.url}>
                    {link.label}
                  </ExternalLink>
                );
              })}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
