import { useEffect, useState, type ReactNode } from 'react';
import { isDarkTheme, useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { cx } from '../components/ui';
import { fmt } from '../i18n';
import { APP_VERSION } from '../utils/version';
import type { Lang } from '../types/content';

type NavKey = 'exam' | 'home' | 'lugemine' | 'kuulamine' | 'kirjutamine' | 'grammatika' | 'sonavara' | 'training' | 'mistakes' | 'progress' | 'settings';

const NAV: { key: NavKey; path: string; dot?: string }[] = [
  { key: 'home', path: ROUTES.home },
  { key: 'lugemine', path: ROUTES.lugemine, dot: 'bg-blue-600' },
  { key: 'kuulamine', path: ROUTES.kuulamine, dot: 'bg-emerald-600' },
  { key: 'kirjutamine', path: ROUTES.kirjutamine, dot: 'bg-orange-500' },
  { key: 'grammatika', path: ROUTES.grammatika, dot: 'bg-violet-600' },
  { key: 'sonavara', path: ROUTES.sonavara, dot: 'bg-violet-600' },
  { key: 'exam', path: ROUTES.exam },
  { key: 'training', path: ROUTES.training },
  { key: 'mistakes', path: ROUTES.mistakes },
  { key: 'progress', path: ROUTES.progress },
  { key: 'settings', path: ROUTES.settings },
];

function isActive(path: string, current: string): boolean {
  if (path === '/') return current === '/';
  return current === path || current.startsWith(`${path}/`);
}

function LangSwitch() {
  const { lang, setLang, t } = useAppState();
  return (
    <div role="group" aria-label={t.settings.language} className="inline-flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-600">
      {(['et', 'ru'] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          lang={l}
          className={cx(
            'min-h-9 min-w-10 rounded-md px-2 text-sm font-semibold uppercase',
            lang === l ? 'bg-brand-600 text-white' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { state, setTheme, t } = useAppState();
  const isDark = isDarkTheme(state.settings.theme);
  const next = isDark ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="inline-flex min-h-9 min-w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
      aria-label={`${t.settings.theme}: ${isDark ? t.settings.themeLight : t.settings.themeDark}`}
      data-theme-pref={state.settings.theme}
    >
      <span aria-hidden="true">{isDark ? '☀' : '☾'}</span>
    </button>
  );
}

export function AppLayout({ path, children }: { path: string; children: ReactNode }) {
  const { t, recovered } = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    document.getElementById('main')?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, [path]);

  const navLinks = (
    <ul className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = isActive(item.path, path);
        return (
          <li key={item.key}>
            <a
              href={href(item.path)}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium',
                active
                  ? 'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
              )}
            >
              <span aria-hidden="true" className={cx('h-2.5 w-2.5 rounded-full', item.dot ?? 'bg-slate-300 dark:bg-slate-600')} />
              {t.nav[item.key]}
            </a>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="min-h-dvh">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2 dark:focus:bg-slate-900">
        {t.app.skipToContent}
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <button
            type="button"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 lg:hidden dark:border-slate-600"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? t.app.closeMenu : t.app.menu}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
          </button>
          <a href={href('/')} className="flex items-center gap-2 font-bold">
            <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm text-white">B2</span>
            <span>{t.app.name}</span>
            {/* Small flag mark: the only direct use of the national colours. */}
            <span aria-hidden="true" className="flex h-3 w-4 flex-col overflow-hidden rounded-[2px] ring-1 ring-slate-300 dark:ring-slate-600">
              <span className="flex-1 bg-brand-500" />
              <span className="flex-1 bg-black" />
              <span className="flex-1 bg-white" />
            </span>
          </a>
          <div className="ml-auto flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {menuOpen && (
        <nav id="mobile-nav" aria-label={t.app.mainNav} className="border-b border-slate-200 bg-white p-3 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          {navLinks}
        </nav>
      )}

      <div className="mx-auto flex max-w-6xl gap-8 px-4 py-6">
        <nav aria-label={t.app.mainNav} className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-20">{navLinks}</div>
        </nav>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
          {recovered && <p role="alert" className="mb-4 rounded-lg bg-amber-100 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t.backup.recovered} <a className="underline" href={href(ROUTES.settings)}>{t.settings.title}</a></p>}
          {children}
        </main>
      </div>

      <footer className="border-t border-slate-200 py-6 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <div className="mx-auto max-w-6xl space-y-1 px-4">
          <p>{t.app.footerNote}</p>
          <p data-testid="voice-credits">
            {t.app.voiceCredits}{" "}
            <a className="underline" href="https://huggingface.co/rhasspy/piper-voices/tree/main/et/et_EE/news/medium" target="_blank" rel="noopener noreferrer">Piper</a>
            {" · "}
            <a className="underline" href="https://metashare.ut.ee/repository/browse/speech-corpus-of-estonian-news-sentences/37b7c5d6a0d411eebb4773db10791bcfb0c0cf788d2d4030bfaf2f2e6e55dd8d/" target="_blank" rel="noopener noreferrer">META-SHARE</a>
            {" · "}
            <a className="underline" href="https://www.openslr.org/109/" target="_blank" rel="noopener noreferrer">Hi-Fi TTS</a>
          </p>
          <p>{fmt(t.app.version, { version: APP_VERSION })}</p>
        </div>
      </footer>
    </div>
  );
}
