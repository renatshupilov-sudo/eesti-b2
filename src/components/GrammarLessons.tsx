import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { loc } from '../i18n';
import { getExercise } from '../services/content';
import { Card, ExternalLink } from './ui';
import { grammarLessons } from '../services/content/grammarLessons';

const labels = {
  et: { title: 'Õpi grammatikareegleid', note: 'Õppematerjal on prototüüp. Keeletoimetaja kontroll on veel tegemata.', examples: 'Näited', source: 'EKI allikas', practice: 'Harjuta', noPractice: 'Harjutus ei ole praegu saadaval.', preliminary: 'Esialgne reegel; allika täisteksti vastavus kontrollimata.' },
  ru: { title: 'Изучи правила грамматики', note: 'Материал предварительный. Проверка преподавателем ещё не проведена.', examples: 'Примеры', source: 'Источник EKI', practice: 'Практика', noPractice: 'Упражнение сейчас недоступно.', preliminary: 'Предварительное правило; соответствие полному тексту источника не проверено.' },
};

export function GrammarLessons() {
  const { lang } = useAppState();
  const t = labels[lang];
  return (
    <section aria-labelledby="grammar-lessons-title" className="space-y-3">
      <h2 id="grammar-lessons-title" className="text-xl font-semibold">{t.title}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">{t.note}</p>
      {grammarLessons.map((lesson) => {
        const practice = lesson.practice.map(getExercise).filter((ex) => ex !== undefined);
        return (
          <Card key={lesson.id}>
            <details className="space-y-3">
              <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">{loc(lesson.title, lang)}</summary>
              {lesson.sourceStatus === 'unverified' && <p className="text-sm text-slate-600 dark:text-slate-300">{t.preliminary}</p>}
              <p lang={lang}>{loc(lesson.rule, lang)}</p>
              <h3 className="font-semibold">{t.examples}</h3>
              <ul className="space-y-2">
                {lesson.examples.map((example) => (
                  <li key={example.et}>
                    <p lang="et" className="font-medium">{example.et}</p>
                    {lang === 'ru' && <p lang="ru" className="text-sm text-slate-600 dark:text-slate-300">{example.ru}</p>}
                  </li>
                ))}
              </ul>
              <ExternalLink href={lesson.source}>{t.source}</ExternalLink>
              <h3 className="font-semibold">{t.practice}</h3>
              {practice.length !== lesson.practice.length && <p role="status">{t.noPractice}</p>}
              {practice.length > 0 && (
                <ul className="space-y-1">
                  {practice.map((ex) => (
                    <li key={ex.id}>
                      <a className="inline-flex min-h-11 items-center text-brand-600 underline dark:text-sky-400" href={href(ROUTES.exercise(ex.id))}>{loc(ex.title, lang)}</a>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </Card>
        );
      })}
    </section>
  );
}
