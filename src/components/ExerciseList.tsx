import type { Exercise } from '../types/content';
import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { loc } from '../i18n';
import { Card } from './ui';
import { ExerciseMeta } from './ExerciseMeta';

export function ExerciseList({ exercises }: { exercises: Exercise[] }) {
  const { t, lang, state } = useAppState();
  if (exercises.length === 0) return <p className="text-slate-600 dark:text-slate-400">{t.section.noExercises}</p>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {exercises.map((ex) => {
        const last = [...state.attempts].reverse().find((a) => a.exerciseId === ex.id);
        return (
          <li key={ex.id}>
            <Card className="flex h-full flex-col gap-3">
              <h3 className="text-lg font-semibold">
                <a href={href(ROUTES.exercise(ex.id))} className="hover:underline" lang="et">
                  {ex.title.et}
                </a>
              </h3>
              {lang === 'ru' && <p className="-mt-2 text-sm text-slate-600 dark:text-slate-400">{ex.title.ru}</p>}
              <ExerciseMeta exercise={ex} />
              <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  {last ? `${last.correct}/${last.total}` : ''}
                </span>
                <a
                  href={href(ROUTES.exercise(ex.id))}
                  className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
                  aria-label={`${t.section.start}: ${loc(ex.title, lang)}`}
                >
                  {t.section.start}
                </a>
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
