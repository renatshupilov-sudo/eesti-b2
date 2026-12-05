import { useAppState } from '../hooks/useAppState';
import { href } from '../hooks/useHashRoute';
import { LinkButton, PageTitle } from '../components/ui';

export function NotFoundPage({ message }: { message?: 'exercise' }) {
  const { t } = useAppState();
  return (
    <div>
      <PageTitle lead={message === 'exercise' ? t.exercise.notFound : undefined}>{t.notFound.title}</PageTitle>
      <LinkButton href={href('/')}>{t.notFound.back}</LinkButton>
    </div>
  );
}
