import { href, ROUTES } from '../hooks/useHashRoute';
import { BackupPanel } from '../components/BackupPanel';
import { useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { Button, Card, PageTitle, cx } from '../components/ui';
import type { ThemePreference } from '../services/storage/schema';
import type { Lang } from '../types/content';

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { value: T; label: string; lang?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label
          key={o.value}
          className={cx(
            'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-2 px-4',
            value === o.value ? 'border-brand-600 bg-brand-50 dark:bg-slate-800' : 'border-slate-300 dark:border-slate-600',
          )}
        >
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="h-4 w-4 accent-brand-600" />
          <span lang={o.lang}>{o.label}</span>
        </label>
      ))}
    </div>
  );
}

export function SettingsPage() {
  const { t, state, setLang, setTheme, reset, persistence } = useAppState();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);

  return (
    <div className="space-y-6">
      <PageTitle>{t.settings.title}</PageTitle>
      {persistence !== 'saved' && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-900 dark:bg-red-950 dark:text-red-100" data-testid="storage-alert">
          {persistence === 'protected' ? t.settings.storageProtected : t.settings.storageFailed}
        </p>
      )}
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t.settings.language}</h2>
        <Choice<Lang>
          name={t.settings.language}
          value={state.settings.lang}
          onChange={setLang}
          options={[
            { value: 'et', label: 'Eesti keel', lang: 'et' },
            { value: 'ru', label: 'Русский', lang: 'ru' },
          ]}
        />
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t.settings.theme}</h2>
        <Choice<ThemePreference>
          name={t.settings.theme}
          value={state.settings.theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: t.settings.themeLight },
            { value: 'dark', label: t.settings.themeDark },
            { value: 'system', label: t.settings.themeSystem },
          ]}
        />
      </Card>
      <Card><a className="font-semibold text-brand-600 underline dark:text-sky-400" href={href(ROUTES.review)}>{t.reviewQueue.title}</a></Card>
      <BackupPanel />
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t.settings.data}</h2>
        <p className="text-sm text-slate-700 dark:text-slate-300">{t.settings.dataNote}</p>
        <p className="text-sm text-slate-700 dark:text-slate-300">{t.settings.dictionaryNote}</p>
        {!confirming ? (
          <Button variant="secondary" onClick={() => { setConfirming(true); setDone(false); }}>
            {t.settings.reset}
          </Button>
        ) : (
          <div className="space-y-2" role="alertdialog" aria-label={t.settings.reset}>
            <p className="font-medium text-red-800 dark:text-red-300">{t.settings.resetWarning}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={() => { reset(); setConfirming(false); setDone(true); }}>
                {t.settings.resetConfirm}
              </Button>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                {t.settings.resetCancel}
              </Button>
            </div>
          </div>
        )}
        {done && <p role="status" className="text-green-800 dark:text-green-300">{t.settings.resetDone}</p>}
      </Card>
    </div>
  );
}
