import type { Exercise } from '../types/content';
import { useAppState } from '../hooks/useAppState';
import { Badge } from './ui';
import { skillAccent } from '../utils/skillStyle';
import { grammarName } from '../services/content';
import { loc } from '../i18n';

export function ExerciseMeta({ exercise }: { exercise: Exercise }) {
  const { t, lang } = useAppState();
  return (
    <div className="flex flex-wrap gap-2">
      <Badge className={skillAccent[exercise.skill].badge}>{t.skills[exercise.skill]}</Badge>
      <Badge>{exercise.level}</Badge>
      <Badge>{t.types[exercise.type]}</Badge>
      {exercise.grammar.map((g) => {
        const name = grammarName(g);
        return <Badge key={g}>{name ? loc(name, lang) : g}</Badge>;
      })}
    </div>
  );
}
