import { useAppState } from '../hooks/useAppState';
import { exercisesBySkill } from '../services/content';
import { Card, PageTitle } from '../components/ui';
import { ExerciseList } from '../components/ExerciseList';

/** Listening: real ERR segments only. Explains how tasks are made, then lists them. */
export function KuulaminePage() {
  const { t } = useAppState();
  const list = exercisesBySkill('kuulamine');
  return (
    <div className="space-y-8">
      <PageTitle lead={t.sections.kuulamine}>{t.nav.kuulamine}</PageTitle>
      <section>
        <h2 className="mb-3 text-xl font-semibold">{t.section.exercisesTitle}</h2>
        {list.length > 0 ? <ExerciseList exercises={list} /> : <p data-testid="kuulamine-empty" className="text-slate-700 dark:text-slate-300">{t.kuulamine.empty}</p>}
      </section>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t.kuulamine.title}</h2>
        <p>{t.kuulamine.body}</p>
        <p>{t.kuulamine.why}</p>
        <p>{t.kuulamine.plan}</p>
      </Card>
    </div>
  );
}
