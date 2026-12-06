import type { Lang } from '../types/content';

/** Formats an ISO date; returns '—' for invalid/corrupted values instead of throwing. */
export function formatDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'et-EE', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

/** Formats a YYYY-MM-DD day without time; '—' for invalid values. */
export function formatDay(day: string, lang: Lang): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'et-EE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
}
