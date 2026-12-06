import { ReviewPage } from './pages/ReviewPage';
import { DiagnosticPage } from './pages/DiagnosticPage';
import { ExamWritingPage } from './pages/ExamWritingPage';
import { ExamMenuPage } from './pages/ExamMenuPage';
import { ExamPage } from './pages/ExamPage';
import { AppLayout } from './layouts/AppLayout';
import { matchRoute, useHashRoute } from './hooks/useHashRoute';
import { HomePage } from './pages/HomePage';
import { SectionPage } from './pages/SectionPage';
import { ExercisePage } from './pages/ExercisePage';
import { WritingPage } from './pages/WritingPage';
import { MistakesPage } from './pages/MistakesPage';
import { ProgressPage } from './pages/ProgressPage';
import { TrainingPage } from './pages/TrainingPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  const path = useHashRoute();
  const route = matchRoute(path);
  let page;
  switch (route.name) {
    case 'exam':
      page = <ExamMenuPage />;
      break;
    case 'exam-writing':
      page = <ExamWritingPage />;
      break;
    case 'exam-listening':
      page = <ExamPage key="listening" mode="kuulamine" />;
      break;
    case 'exam-reading':
      page = <ExamPage key="reading" />;
      break;
    case 'diagnostic':
      page = <DiagnosticPage />;
      break;
    case 'home':
      page = <HomePage />;
      break;
    case 'section':
      page = <SectionPage section={route.section} />;
      break;
    case 'exercise':
      page = <ExercisePage id={route.id} checkTopic={route.checkTopic} />;
      break;
    case 'writing':
      page = <WritingPage id={route.id} />;
      break;
    case 'mistakes':
      page = <MistakesPage />;
      break;
    case 'progress':
      page = <ProgressPage />;
      break;
    case 'training':
      page = <TrainingPage />;
      break;
    case 'review':
      page = <ReviewPage key={route.kind + ':' + route.id} id={route.id} kind={route.kind} />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    default:
      page = <NotFoundPage />;
  }
  return <AppLayout path={path}>{page}</AppLayout>;
}
