import type { Skill } from '../types/content';
import { useAppState } from '../hooks/useAppState';
import { exercisesBySkill, grammarCategories, topics, exercises } from '../services/content';
import { loc } from '../i18n';
import { Badge, Card, PageTitle } from '../components/ui';
import { ExerciseList } from '../components/ExerciseList';
import { GrammarLessons } from '../components/GrammarLessons';
import { VocabularyCards } from '../components/VocabularyCards';
import { WritingTaskList } from '../components/WritingTaskList';
import { KuulaminePage } from './KuulaminePage';

function Planned({ items }: { items: string[] }) {
  const { t } = useAppState();
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">
        {t.section.plannedTitle} <Badge className="ml-1 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t.home.inDevelopment}</Badge>
      </h2>
      <ul className="list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-300">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </Card>
  );
}

export function SectionPage({ section }: { section: Skill }) {
  const { t, lang } = useAppState();
  if (section === 'kuulamine') return <KuulaminePage />;
  const list = exercisesBySkill(section);

  return (
    <div className="space-y-8">
      <PageTitle lead={t.sections[section]}>{t.nav[section]}</PageTitle>
      {section === 'kirjutamine' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t.section.kirjutamineNote}</p>}

      {section === 'grammatika' && <GrammarLessons />}

      {section === 'sonavara' && <VocabularyCards />}

      {section === 'kirjutamine' && <WritingTaskList />}

      <section>
        <h2 className="mb-3 text-xl font-semibold">{t.section.exercisesTitle}</h2>
        <ExerciseList exercises={list} />
      </section>

      {section === 'grammatika' && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">{t.section.grammarTopicsTitle}</h2>
          <ul className="flex flex-wrap gap-2">
            {grammarCategories.map((g) => {
              const n = exercises.filter((e) => e.grammar.includes(g.id)).length;
              return (
                <li key={g.id}>
                  <Badge className={n ? 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200' : undefined}>
                    {loc(g.name, lang)} {n ? `(${n})` : `· ${t.section.comingSoon}`}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {section === 'sonavara' && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">{t.section.topicsTitle}</h2>
          <ul className="flex flex-wrap gap-2">
            {topics
              .filter((tp) => tp.id !== 'igapaevaelu')
              .map((tp) => {
                const n = list.filter((e) => e.topic === tp.id).length;
                return (
                  <li key={tp.id}>
                    <Badge className={n ? 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200' : undefined}>
                      {loc(tp.name, lang)} {n ? `(${n})` : `· ${t.section.comingSoon}`}
                    </Badge>
                  </li>
                );
              })}
          </ul>
        </section>
      )}

      {section === 'lugemine' && <Planned items={t.section.lugeminePlanned} />}
      {section === 'kirjutamine' && <Planned items={t.section.kirjutaminePlanned} />}
      {section === 'sonavara' && <Planned items={t.section.sonavaraPlanned} />}
    </div>
  );
}
