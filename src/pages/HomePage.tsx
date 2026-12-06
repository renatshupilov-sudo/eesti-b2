import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { fmt } from '../i18n';
import { exercisesBySkill } from '../services/content';
import { Badge, Card, LinkButton } from '../components/ui';
import { skillAccent } from '../utils/skillStyle';
import { APP_VERSION } from '../utils/version';
import type { Skill } from '../types/content';

const SKILL_CARDS: Skill[] = ['lugemine', 'kuulamine', 'kirjutamine', 'grammatika', 'sonavara'];

export function HomePage() {
  const { t } = useAppState();
  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8 dark:bg-slate-900 dark:ring-slate-800">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-600 dark:text-sky-400">{t.app.name}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" lang="et">{t.app.slogan}</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-700 dark:text-slate-300">{t.home.intro}</p>
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {fmt(t.home.versionNote, { version: APP_VERSION })}
        </p>
      </section>

      <Card><p>{t.diagnostic.intro}</p><LinkButton href={href(ROUTES.diagnostic)}>{t.diagnostic.title}</LinkButton></Card>
      <section>
        <h2 className="mb-3 text-xl font-semibold">{t.home.pathTitle}</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {t.home.path.map((step, i) => (
            <li key={i} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">{t.home.sectionsTitle}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SKILL_CARDS.map((skill) => {
            const count = exercisesBySkill(skill).length;
            return (
              <li key={skill}>
                <a href={href(`/${skill}`)} className="block h-full rounded-xl focus-visible:outline-2">
                  <Card className="h-full overflow-hidden p-0 hover:border-brand-500 sm:p-0">
                    <div className={`h-1.5 ${skillAccent[skill].bar}`} aria-hidden="true" />
                    <div className="space-y-2 p-4">
                      <h3 className={`text-lg font-semibold ${skillAccent[skill].text}`}>{t.nav[skill]}</h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300">{t.sections[skill]}</p>
                      {count > 0 ? <Badge>{fmt(t.home.exercisesCount, { count })}</Badge> : <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t.home.inDevelopment}</Badge>}
                    </div>
                  </Card>
                </a>
              </li>
            );
          })}
          {(['training', 'mistakes', 'progress'] as const).map((key) => (
            <li key={key}>
              <a href={href(ROUTES[key])} className="block h-full rounded-xl">
                <Card className="h-full space-y-2 hover:border-brand-500">
                  <h3 className="text-lg font-semibold">{t.nav[key]}</h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{t.sections[key]}</p>
                </Card>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
