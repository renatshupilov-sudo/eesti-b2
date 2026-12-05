import { describe, expect, it } from 'vitest';
import { matchRoute, ROUTES } from '../../src/hooks/useHashRoute';
import { sonaveebUrl } from '../../src/services/links';

describe('hash routes', () => {
  it('matches every section and exercise route', () => {
    expect(matchRoute('/')).toEqual({ name: 'home' });
    expect(matchRoute('/grammatika/')).toEqual({ name: 'section', section: 'grammatika' });
    expect(matchRoute(ROUTES.exercise('kohakaanded'))).toEqual({ name: 'exercise', id: 'kohakaanded' });
    expect(matchRoute('/minu-vead')).toEqual({ name: 'mistakes' });
    expect(matchRoute('/minu-edusammud')).toEqual({ name: 'progress' });
    expect(matchRoute('/seaded')).toEqual({ name: 'settings' });
    expect(matchRoute('/olematu')).toEqual({ name: 'not-found' });
  });

  it('builds Sõnaveeb links with encoded lemma', () => {
    expect(sonaveebUrl('läbi lugema')).toBe('https://sonaveeb.ee/search/unif/dlall/eki/l%C3%A4bi%20lugema/1/est');
  });
});
