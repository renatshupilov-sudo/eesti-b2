import type { Exercise } from '../../types/content';

/**
 * QUALITY-001: heuristic B2/language checks for defects that audits kept finding
 * (Dec 2026 audit rounds on #183–#204). All results are WARNINGS: a human or the
 * auditor decides. Each message starts with a code so it can be referenced in PRs.
 *
 * Q1 explanation uses „tähendab + ma/da-infinitive“ (should be -mine form or „tähendab, et …“)
 * Q2 dropdown key's stem already occurs in the item text (definition / paraphrase giveaway)
 * Q3 a dropdown distractor occurs in the item text (eliminable, or repeats the stem)
 * Q4 MC correct option copies five or more consecutive words from the passage
 * Q5 blanket rule in an explanation („ei sobi kunagi“, „alati vale“ …)
 * Q6 item-level „pusiuhendid“ on every item of a vocabulary set (tag only real fixed phrases)
 */

const lower = (s: string) => s.normalize('NFC').toLocaleLowerCase('et');
const words = (s: string) => lower(s).match(/[\p{L}\p{M}-]+/gu) ?? [];

// Pronouns and common words that end in -da/-ta/-ma but are not infinitives.
const NOT_INFINITIVE = new Set([
  'seda', 'teda', 'mida', 'keda', 'neid', 'sama', 'ema', 'oma', 'tema', 'enda', 'meda', 'midagi',
  'ilma', 'summa', 'teema', 'kooma', 'probleema', 'skeema', 'dilemma', 'kinda', 'aeda', 'kõrda',
  'pada', 'rida', 'aasta', 'kasta', 'rada', 'sada', 'kolmanda', 'teda', 'nõuda', 'vahenda', 'seista', 'pidada',
]);

/** Q1: „tähendab [≤3 words] Xma/Xda/Xta“ where X… is an infinitive, not a noun. */
export function infinitiveAfterTahendama(text: string): string | null {
  for (const sentence of text.split(/(?<=[.;:!?])\s+/)) {
    const w = words(sentence);
    for (let i = 0; i < w.length; i++) {
      const wi = w[i] ?? '';
      if (!/^tähenda(b|vad|ks|ksid|nud)$/.test(wi)) continue;
      // „tähendab, et …“ is fine.
      const after = sentence.slice(lower(sentence).indexOf(wi) + wi.length).trimStart();
      if (after.startsWith(',')) continue;
      // Only the clause right after the verb: stop at , ; : ( so list items are not mixed up.
      const clause = words(after.split(/[,;:(]/)[0] ?? '');
      for (let j = 0; j < Math.min(4, clause.length); j++) {
        const t = clause[j] ?? '';
        if (t.length >= 5 && /(ma|da|[sl]ta)$/.test(t) && !NOT_INFINITIVE.has(t)) return [wi, ...clause.slice(0, j + 1)].join(' ');
        if (t === 'ja' || t === 'või' || t === 'ning') break;
      }
    }
  }
  return null;
}

function collectExplanations(node: unknown, out: string[]) {
  if (Array.isArray(node)) {
    for (const x of node) collectExplanations(x, out);
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'explanation' && v && typeof v === 'object' && typeof (v as { et?: unknown }).et === 'string') {
        out.push((v as { et: string }).et);
      } else collectExplanations(v, out);
    }
  }
}

const BLANKET = [
  /ei sobi kunagi/u, /alati vale/u, /mitte kunagi ei/u, /ei ühildu kunagi/u, /kasutatakse ainult inimeste kohta/u,
  /on alati/u, /ei kasutata kunagi/u,
];

const stem = (w: string) => w.slice(0, 5);

export function lintQuality(ex: Exercise): string[] {
  const warnings: string[] = [];
  const explanations: string[] = [];
  collectExplanations(ex, explanations);
  for (const e of explanations) {
    const hit = infinitiveAfterTahendama(e);
    if (hit) warnings.push(`Q1 explanation: „${hit}“ — use -mine form or „tähendab, et …“`);
    for (const re of BLANKET) {
      const m = lower(e).match(re);
      if (m) warnings.push(`Q5 explanation has a blanket rule „${m[0]}“ — check it or scope it to this sentence`);
    }
  }

  // Q2/Q3 only for vocabulary sets: grammar sets test forms of the same stem on purpose.
  if (ex.type === 'dropdown' && ex.skill === 'sonavara') {
    let tagged = 0;
    for (const item of ex.items) {
      if (item.grammar?.includes('pusiuhendid')) tagged++;
      for (const gap of item.gaps) {
        const rest = words(item.text.replace('{{' + gap.id + '}}', ' '));
        const key = gap.answers[0] ?? '';
        const keyWords = words(key).filter((w) => w.length >= 6);
        for (const kw of keyWords) {
          const s = stem(kw);
          const found = rest.find((w) => w.startsWith(s));
          if (found) warnings.push(`Q2 ${item.id}/${gap.id}: key „${key}“ shares stem „${s}“ with „${found}“ in the text (giveaway?)`);
        }
        for (const option of gap.options ?? []) {
          if (gap.answers.includes(option)) continue;
          for (const ow of words(option).length === 1 ? words(option).filter((w) => w.length >= 5) : []) {
            const s = stem(ow);
            const found = rest.find((w) => w.startsWith(s));
            if (found) warnings.push(`Q3 ${item.id}/${gap.id}: distractor „${option}“ shares stem with „${found}“ in the text`);
          }
        }
      }
    }
    if (ex.skill === 'sonavara' && ex.items.length >= 8 && tagged === ex.items.length) {
      warnings.push('Q6 every item is tagged „pusiuhendid“ — tag only real fixed phrases (ühendverbid, idioomid)');
    }
  }

  if (ex.type === 'multiple-choice' && 'passage' in ex && ex.passage) {
    const passage = words(ex.passage.paragraphs.join(' ')).join(' ');
    for (const item of ex.items) {
      const correct = item.options.find((o) => o.id === item.correct);
      if (!correct) continue;
      const w = words(correct.text);
      for (let i = 0; i + 5 <= w.length; i++) {
        const gram = w.slice(i, i + 5).join(' ');
        if ((' ' + passage + ' ').includes(' ' + gram + ' ')) {
          warnings.push(`Q4 ${item.id}: correct option copies „${gram}“ from the passage — paraphrase it`);
          break;
        }
      }
    }
  }
  return warnings;
}
