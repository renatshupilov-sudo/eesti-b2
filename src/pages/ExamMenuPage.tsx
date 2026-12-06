import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { Card, LinkButton, PageTitle } from '../components/ui';

export function ExamMenuPage() {
  const { t } = useAppState();
  return <div className="space-y-4">
    <PageTitle lead={t.exam.note}>{t.nav.exam}</PageTitle>
    <Card><LinkButton href={href(ROUTES.examReading)}>{t.exam.title}</LinkButton></Card>
    <Card><LinkButton href={href(ROUTES.examListening)}>{t.exam.listeningTitle}</LinkButton></Card>
    <Card><LinkButton href={href(ROUTES.examWriting)}>{t.exam.writingTitle}</LinkButton></Card>
  </div>;
}
