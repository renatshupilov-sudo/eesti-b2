import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { fmt } from '../i18n';
import { writingTasks } from '../services/content/writingTasks';
import { Badge, Card } from './ui';

export function WritingTaskList() {
  const { t, lang } = useAppState();
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t.writing.listTitle}</h2>
      <p className="text-slate-700 dark:text-slate-300">{t.writing.listLead}</p>
      <ul className="grid gap-4 md:grid-cols-2">
        {writingTasks.map((w) => (
          <li key={w.id}>
            <Card className="flex h-full flex-col gap-2">
              <h3 className="text-lg font-semibold">
                <a href={href(ROUTES.writing(w.id))} className="hover:underline" lang="et">
                  {w.title.et}
                </a>
              </h3>
              {lang === 'ru' && <p className="-mt-1 text-sm text-slate-600 dark:text-slate-400">{w.title.ru}</p>}
              <div className="flex flex-wrap gap-2">
                <Badge>{t.writing.kinds[w.kind]}</Badge>
                <Badge>{fmt(t.writing.target, { n: w.targetWords })}</Badge>
                <Badge>{w.level}</Badge>
              </div>
              <div className="mt-auto pt-2 text-right">
                <a
                  href={href(ROUTES.writing(w.id))}
                  className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
                  aria-label={`${t.writing.open}: ${lang === 'ru' ? w.title.ru : w.title.et}`}
                >
                  {t.writing.open}
                </a>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
