import { useEffect, useState } from 'react';

/**
 * Minimal hash router. GitHub Pages has no SPA fallback, so routes live in the
 * hash: https://renatshupilov-sudo.github.io/eesti-b2/#/grammatika
 * Reloading or sharing any URL therefore always works. See docs/PROJECT_SPEC.md.
 */
export function currentPath(): string {
  const raw = window.location.hash.replace(/^#/, '');
  return raw.startsWith('/') ? raw : '/';
}

export function useHashRoute(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const onChange = () => setPath(currentPath());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

export function href(path: string): string {
  return `#${path}`;
}

export type Route =
  | { name: 'exam' }
  | { name: 'exam-reading' }
  | { name: 'exam-listening' }
  | { name: 'exam-writing' }
  | { name: 'diagnostic' }
  | { name: 'home' }
  | { name: 'section'; section: 'lugemine' | 'kuulamine' | 'kirjutamine' | 'grammatika' | 'sonavara' }
  | { name: 'exercise'; id: string; checkTopic?: string }
  | { name: 'writing'; id: string }
  | { name: 'mistakes' }
  | { name: 'progress' }
  | { name: 'training' }
  | { name: 'review'; id?: string; kind?: 'exercise' | 'writing' }
  | { name: 'settings' }
  | { name: 'not-found' };

export const ROUTES = {
  home: '/',
  diagnostic: '/diagnostika',
  exam: '/eksam',
  examWriting: '/eksam/kirjutamine',
  examListening: '/eksam/kuulamine',
  examReading: '/eksam/lugemine',
  lugemine: '/lugemine',
  kuulamine: '/kuulamine',
  kirjutamine: '/kirjutamine',
  grammatika: '/grammatika',
  sonavara: '/sonavara',
  mistakes: '/minu-vead',
  progress: '/minu-edusammud',
  training: '/treening',
  settings: '/seaded',
  review: '/ulevaatus',
  reviewItem: (kind: 'exercise' | 'writing', id: string) => `/ulevaatus/${kind}/${encodeURIComponent(id)}`,
  delayed: (id: string, topic: string) => `/harjutus/${encodeURIComponent(id)}?check=${encodeURIComponent(topic)}`,
  exercise: (id: string) => `/harjutus/${encodeURIComponent(id)}`,
  writing: (id: string) => `/kirjutamine/${encodeURIComponent(id)}`,
} as const;

export function matchRoute(path: string): Route {
  const clean = path.split('?')[0]?.replace(/\/+$/, '') || '/';
  if (clean === ROUTES.exam) return { name: 'exam' };
  if (clean === ROUTES.examWriting) return { name: 'exam-writing' };
  if (clean === ROUTES.examListening) return { name: 'exam-listening' };
  if (clean === ROUTES.examReading) return { name: 'exam-reading' };
  if (clean === ROUTES.diagnostic) return { name: 'diagnostic' };
  if (clean === '/') return { name: 'home' };
  for (const section of ['lugemine', 'kuulamine', 'kirjutamine', 'grammatika', 'sonavara'] as const) {
    if (clean === `/${section}`) return { name: 'section', section };
  }
  if (clean === ROUTES.mistakes) return { name: 'mistakes' };
  if (clean === ROUTES.progress) return { name: 'progress' };
  if (clean === ROUTES.training) return { name: 'training' };
  if (clean === ROUTES.review) return { name: 'review' };
  const review = /^\/ulevaatus\/(exercise|writing)\/([a-z0-9-]+)$/.exec(clean);
  if (review?.[2]) return { name: 'review', kind: review[1] as 'exercise' | 'writing', id: review[2] };
  if (clean === ROUTES.settings) return { name: 'settings' };
  const wr = /^\/kirjutamine\/([^/]+)$/.exec(clean);
  if (wr?.[1]) return { name: 'writing', id: decodeURIComponent(wr[1]) };
  const ex = /^\/harjutus\/([^/]+)$/.exec(clean);
  if (ex?.[1]) return { name: 'exercise', id: decodeURIComponent(ex[1]), ...(path.includes('?check=') ? { checkTopic: new URLSearchParams(path.split('?')[1]).get('check') ?? undefined } : {}) };
  return { name: 'not-found' };
}
