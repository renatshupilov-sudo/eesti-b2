import type { WritingKind, WritingTask } from './writingTasks';

/**
 * In-browser hints for a free-writing answer. These are pattern checks, not
 * grading: they cannot judge case endings, rektsioon, naturalness or content
 * quality, and they can flag a correct sentence. Every finding is phrased in
 * the UI as "check this place".
 */
export type CheckId =
  | 'paragraphs'
  | 'greeting'
  | 'closing'
  | 'signature'
  | 'register-formal'
  | 'register-informal'
  | 'long-sentences'
  | 'short-sentences'
  | 'connectors'
  | 'repetition'
  | 'commas'
  | 'kantseliit'
  | 'percent';

export interface CheckResult {
  id: CheckId;
  ok: boolean;
  /** Values for the message template, e.g. counts. */
  vars?: Record<string, string | number>;
  /** Short quotes from the text that the learner should look at. */
  quotes?: string[];
}

const isLetter = (k: WritingKind) => k === 'poolametlik-kiri' || k === 'mitteametlik-kiri';

export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?…])\s+(?=[A-ZÕÄÖÜŠŽ0-9„"])/u)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}]/u.test(s));
}

const words = (s: string) => s.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t));
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

const GREETING = /^(tere|lugupeetud|austatud|hea|head|kallis|kallid|armas|armsad|tervist|tervitus)\b/iu;
const CLOSING = /^(lugupidamisega|parimate soovidega|parimat|tervitades|tervitustega|sõbralikult|kõike head|kõike paremat|kallistades|kallistan|kallistused|kallistusi|ilusat päeva|soojade tervitustega|tänades|kohtumiseni|head aega|(ootan|ootame)(\s+\p{L}+){0,3}\s+(vastust|vastuseid|kohtumist|tagasisidet|kirja)[.!]?$)/iu;

/** Second-person singular pronouns; "sinna" (there) is not one of them. */
const SINA = /(?<![\p{L}])(sa|sina|sul|sinul|sinu|sind|sulle|sinule|sinuga|sinult|sinust|sinus|sinusse)(?![\p{L}])/giu;
/** Plural/polite "teie" forms; "teist" (also = second) and "teis" are left out. */
const TEIE = /(?<![\p{L}])(teie|te|teil|teile|teid|teiega|teilt|teiesse)(?![\p{L}])/giu;

export const CONNECTORS = [
  'seetõttu', 'sellepärast', 'seega', 'samas', 'samuti', 'lisaks', 'kuigi', 'ometi', 'siiski', 'küll', 'esiteks', 'teiseks',
  'kolmandaks', 'kokkuvõttes', 'lõpuks', 'näiteks', 'eelkõige', 'peale selle', 'teisalt', 'ühelt poolt', 'teiselt poolt',
  'vastupidi', 'seevastu', 'niisiis', 'sest', 'kuna', 'mistõttu', 'nii et', 'ehkki', 'pealegi', 'järelikult', 'kuid', 'ent',
  'seepärast', 'seejärel', 'kõigepealt', 'esmalt', 'nimelt', 'seejuures', 'sealjuures',
] as const;

const STOP = new Set([
  'olen', 'oled', 'oleme', 'olete', 'olid', 'olin', 'olnud', 'oleks', 'olla', 'ning', 'kuid', 'sest', 'seda', 'selle', 'need', 'mida',
  'mille', 'siis', 'minu', 'mina', 'meie', 'teie', 'nende', 'tema', 'neid', 'nad', 'kõik', 'väga', 'veel', 'juba', 'ainult', 'võiks',
  'peaks', 'saab', 'saaks', 'saan', 'kuna', 'kuigi', 'samuti', 'aga', 'kui', 'mis', 'kes', 'oma', 'ka', 'ei', 'ole', 'see', 'et', 'ja',
  'või', 'nii', 'siin', 'seal', 'mitte', 'rohkem', 'kõige', 'palju', 'kas', 'mind', 'mulle', 'mul', 'teil', 'teile', 'tänan',
  'seetõttu', 'samas', 'lisaks', 'siiski', 'protsenti', 'protsendini', 'protsendile', 'protsendilt', 'protsendipunkti', 'aastal',
]);

const NO_COMMA_BEFORE = new Set(['nii', 'selleks', 'sellepärast', 'seepärast', 'ilma', 'enne', 'kuni', 'otsekui', 'justkui', 'mitte', 'ja', 'ega', 'või', 'ehk', 'ning', 'aga', 'kuid', 'just', 'isegi', 'eriti', 'ainult', 'vaid', 'ka', 'kas', 'mis', 'kes']);
const ASK_VERB = /^(tea|küsi|uuri|mõtle|mõtlen|kaalu|otsusta|vaata|kontrolli|selgita|ütle|huvita|pole kindel|kahtle)/u;
const SUBORDINATORS = new Set(['et', 'sest', 'kuid', 'mis', 'mida', 'mille', 'millest', 'milles', 'millele', 'kes', 'keda', 'kelle', 'kellele', 'kuna', 'kuigi', 'kus', 'kuhu', 'kust', 'millal', 'miks', 'kuidas', 'mistõttu', 'kas']);

const KANTSELIIT: { re: RegExp; label: string }[] = [
  { re: /\bläbi\s+(viia|viima|viidud|viiakse|viidi|viib|viivad)\b|\b(viis|viidi|viiakse|viivad|viib)\s+(\p{L}+\s+)?läbi\b/giu, label: 'läbi viima' },
  { re: /\b(omama|omab|omavad|oman|omasin|omasid|omanud)\b/giu, label: 'omama' },
  { re: /\b(teostama|teostada|teostab|teostati|teostatakse|teostavad)\b/giu, label: 'teostama' },
  // agent "poolt" with a passive form; "poolt ja vastu", "poolt räägib" are fine
  { re: /(?<![\p{L}])poolt\s+(\p{L}+\s+)?\p{L}+(tud|dud|takse|dakse|tav|dav)(?![\p{L}])/giu, label: 'poolt' },
  { re: /\bantud\s+(juhul|küsimus|olukord|teema|probleem)\w*/giu, label: 'antud' },
  { re: /\bmängi\w*\s+(\p{L}+\s+)?(olulist|suurt|tähtsat|keskset)\s+rolli\b/giu, label: 'mängib … rolli' },
  { re: /\bon\s+oluline\s+märkida\b/giu, label: 'on oluline märkida' },
];

function quoteAround(text: string, index: number, len: number): string {
  const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, index - 25)));
  const end = Math.min(text.length, text.indexOf(' ', index + len + 20) === -1 ? text.length : text.indexOf(' ', index + len + 20));
  return '…' + text.slice(start, end).replace(/\s+/g, ' ').trim() + '…';
}

export function findMissingCommas(text: string): string[] {
  const out: string[] = [];
  const flat = text.replace(/\n+/g, ' ');
  const re = /([\p{L}\p{N}]+)\s+([\p{L}]+)/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat))) {
    const prev = m[1]!.toLowerCase();
    const word = m[2]!.toLowerCase();
    // step back so that the second word can be the first one of the next pair
    re.lastIndex = m.index + m[1]!.length;
    if (!SUBORDINATORS.has(word) || NO_COMMA_BEFORE.has(prev)) continue;
    if (word === 'kuid' && prev === 'mitte') continue;
    // "kas … või" (either … or) takes no comma before "kas", but an indirect question
    // after a verb of knowing/asking does ("Ma ei tea, kas tulla või jääda")
    if (word === 'kas' && / või /.test(flat.slice(m.index, m.index + 80)) && !ASK_VERB.test(prev)) continue;
    out.push(quoteAround(flat, m.index, m[0].length));
  }
  // "nii et" (so that) takes a comma before "nii": "Sadas vihma, nii et jäime koju."
  for (const n of flat.matchAll(/(?<=[\p{L}\p{N}])\s+nii\s+et\b/giu)) out.push(quoteAround(flat, n.index ?? 0, n[0].length));
  return out;
}

/** taskText: the task's title and situation; their words are the topic and may repeat. */
export function runWritingChecks(kind: WritingKind, text: string, taskText = ''): CheckResult[] {
  const res: CheckResult[] = [];
  const trimmed = text.trim();
  if (!trimmed) return res;
  const paras = splitParagraphs(trimmed);
  const ls = lines(trimmed);
  const letter = isLetter(kind);

  if (letter) {
    const first = ls[0] ?? '';
    res.push({ id: 'greeting', ok: GREETING.test(first), quotes: [first] });
    const tail = ls.slice(-3);
    res.push({ id: 'closing', ok: tail.some((l) => CLOSING.test(l)) });
    const last = ls[ls.length - 1] ?? '';
    const lw = words(last);
    res.push({ id: 'signature', ok: ls.length > 1 && lw.length >= 1 && lw.length <= 3 && !/[.!?:,]$/.test(last) && /^\p{Lu}/u.test(last) && !CLOSING.test(last) });
  }

  // body paragraphs: in a letter the greeting line and the closing/signature lines are not content paragraphs
  const body = letter ? paras.filter((p) => !(GREETING.test(p) && words(p).length <= 5) && !CLOSING.test(p) && words(p).length > 3) : paras;
  res.push({ id: 'paragraphs', ok: body.length >= 3, vars: { n: body.length } });

  if (kind === 'poolametlik-kiri') {
    const hits = [...trimmed.matchAll(SINA)].map((m) => quoteAround(trimmed, m.index ?? 0, m[0].length));
    res.push({ id: 'register-formal', ok: hits.length === 0, quotes: hits.slice(0, 5) });
  }
  if (kind === 'mitteametlik-kiri') {
    const hits = [...trimmed.matchAll(TEIE)].map((m) => quoteAround(trimmed, m.index ?? 0, m[0].length));
    res.push({ id: 'register-informal', ok: hits.length === 0, quotes: hits.slice(0, 5) });
  }

  const sentences = splitSentences(trimmed.split('\n').filter((l) => !(letter && (GREETING.test(l.trim()) || CLOSING.test(l.trim())))).join('\n'));
  const long = sentences.filter((s) => words(s).length > 35);
  res.push({ id: 'long-sentences', ok: long.length === 0, vars: { n: long.length }, quotes: long.slice(0, 3).map((s) => s.slice(0, 80) + '…') });
  const avg = sentences.length ? sentences.reduce((a, s) => a + words(s).length, 0) / sentences.length : 0;
  res.push({ id: 'short-sentences', ok: sentences.length < 4 || avg >= 7, vars: { avg: String(Math.round(avg * 10) / 10).replace('.', ',') } });

  const lower = ' ' + trimmed.toLowerCase().replace(/[.,!?;:()„“"]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const found = CONNECTORS.filter((c) => lower.includes(' ' + c + ' '));
  const need = letter ? 2 : 3;
  res.push({ id: 'connectors', ok: found.length >= need, vars: { n: found.length, need: Math.max(1, need - found.length), list: found.join(', ') || '–' } });

  const topic = new Set(taskText.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length >= 5).map((w) => w.slice(0, 5)));
  const counts = new Map<string, number>();
  for (const w of lower.split(' ')) {
    if (w.length < 4 || STOP.has(w) || /\d/.test(w) || topic.has(w.slice(0, 5))) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const limit = letter ? 4 : 5;
  const rep = [...counts].filter(([, n]) => n >= limit).sort((a, b) => b[1] - a[1]);
  res.push({ id: 'repetition', ok: rep.length === 0, quotes: rep.slice(0, 5).map(([w, n]) => `${w} ×${n}`) });

  const commas = findMissingCommas(trimmed);
  res.push({ id: 'commas', ok: commas.length === 0, vars: { n: commas.length }, quotes: commas.slice(0, 5) });

  const kq: string[] = [];
  for (const k of KANTSELIIT) for (const m of trimmed.matchAll(k.re)) kq.push(`${k.label}: ${quoteAround(trimmed, m.index ?? 0, m[0].length)}`);
  res.push({ id: 'kantseliit', ok: kq.length === 0, quotes: kq.slice(0, 5) });

  if (kind === 'kokkuvote-arvamus') {
    const pq = [...trimmed.matchAll(/\d+([,.]\d+)?\s*(%|protsen(?!dipunkt)\p{L}*)\s+(võrra)/giu)].map((m) => quoteAround(trimmed, m.index ?? 0, m[0].length));
    res.push({ id: 'percent', ok: pq.length === 0, quotes: pq.slice(0, 3) });
  }
  return res;
}

const NUMBER_WORDS: Record<number, string[]> = {
  1: ['üks', 'ühe'], 2: ['kaks', 'kahe'], 3: ['kolm'], 4: ['neli', 'nelja'], 5: ['viis', 'viie'], 6: ['kuus', 'kuue'],
  7: ['seitse', 'seitsme'], 8: ['kaheksa'], 9: ['üheksa'], 10: ['kümme', 'kümne'],
};

const normalise = (text: string) => ' ' + text.toLowerCase().replace(/[„“"()]/g, ' ').replace(/\s+/g, ' ') + ' ';
const hasWordStart = (hay: string, stem: string) => new RegExp('(?<![\\p{L}])' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(hay);

export interface TaskCheck {
  /** One entry per task point, in order: does the answer contain any keyword for it?
   * null = no keywords configured for this point, so nothing was checked. */
  points: (boolean | null)[];
  /** Summary tasks: how many different figures from the table the answer mentions. */
  figures?: { mentioned: number; total: number; ok: boolean };
  /** Summary tasks: table columns (e.g. years) not named in the answer. */
  missingSeries?: string[];
}

export function runTaskChecks(task: WritingTask, text: string): TaskCheck {
  const hay = normalise(text);
  const points = task.points.map((_, i) => {
    const keys = task.pointKeys?.[i];
    return keys ? keys.some((k) => hasWordStart(hay, k)) : null;
  });
  const out: TaskCheck = { points };
  if (task.data) {
    const values = [...new Set(task.data.rows.flatMap((r) => r.values))];
    // whole numeric tokens only: "54.7" is 54.7, not 54 and 7; "12016" is not 2016
    const nums = new Set([...text.matchAll(/(?<![\d,.])\d+(?:[,.]\d+)?(?![\d])/g)].map((m) => Number(m[0].replace(',', '.'))));
    // whole number words only: "viiskümmend" is not "viis"
    const wordsIn = new Set(hay.split(/[^\p{L}]+/u).filter(Boolean));
    const mentioned = values.filter((v) => nums.has(v) || (NUMBER_WORDS[v] ?? []).some((w) => wordsIn.has(w))).length;
    const need = Math.min(4, values.length);
    out.figures = { mentioned, total: values.length, ok: mentioned >= need };
    // when the columns are years, the first and last year of the period should be named
    // (other columns, e.g. age groups, are often paraphrased: "noorim vanuserühm")
    const ser = task.data.series;
    const ends = ser.every((x) => /^\d{4}$/.test(x)) ? [...new Set([ser[0]!, ser[ser.length - 1]!])] : [];
    // same numeric tokens as the figures: "2016.–2026. aastal" names both years, "2016.5" names neither
    out.missingSeries = ends.filter((y) => !nums.has(Number(y)));
  }
  return out;
}

/** Connectors from CONNECTORS that occur in the text (lowercase, punctuation ignored). */
export function connectorsIn(text: string): string[] {
  const lower = ' ' + text.toLowerCase().replace(/[.,!?;:()„“"]/g, ' ').replace(/\s+/g, ' ') + ' ';
  return CONNECTORS.filter((c) => lower.includes(' ' + c + ' '));
}
