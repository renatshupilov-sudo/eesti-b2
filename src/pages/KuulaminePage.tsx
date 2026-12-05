import { useAppState } from '../hooks/useAppState';
import { Badge, Card, PageTitle } from '../components/ui';

export function KuulaminePage() {
  const { t } = useAppState();
  return (
    <div className="space-y-6">
      <PageTitle lead={t.sections.kuulamine}>{t.nav.kuulamine}</PageTitle>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">
          {t.kuulamine.title} <Badge className="ml-1 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t.home.inDevelopment}</Badge>
        </h2>
        <p>{t.kuulamine.body}</p>
        <p>{t.kuulamine.why}</p>
        <p>{t.kuulamine.plan}</p>
        <p className="font-medium">{t.kuulamine.version}</p>
      </Card>
    </div>
  );
}
