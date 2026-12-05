import type { Reference } from '../../types/content';

/**
 * Sõnaveeb search URL for a lemma. Pattern checked on 2026-12-05:
 * https://sonaveeb.ee/search/unif/dlall/eki/osastav/1/est
 */
export function sonaveebUrl(lemma: string): string {
  return `https://sonaveeb.ee/search/unif/dlall/eki/${encodeURIComponent(lemma)}/1/est`;
}

export function referenceLink(ref: Reference): { label: string; url: string } {
  if ('sonaveeb' in ref) return { label: `Sõnaveeb: ${ref.sonaveeb}`, url: sonaveebUrl(ref.sonaveeb) };
  return { label: ref.label, url: ref.url };
}
