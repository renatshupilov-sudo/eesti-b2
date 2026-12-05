import type { Lang, Localized } from '../types/content';
import { et, type Messages } from './et';
import { ru } from './ru';

export const dictionaries: Record<Lang, Messages> = { et, ru };
export type { Messages };

/** Fills "{name}" placeholders. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? String(vars[key]) : m));
}

/** Picks the text for the current UI language from a content object. */
export function loc(text: Localized, lang: Lang): string {
  return text[lang];
}
