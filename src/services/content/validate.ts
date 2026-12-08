import { ERR_HOSTS, NARRATION_TYPES, exerciseSchema, taxonomySchema, timecodeSeconds, type Exercise, type TaxonomyEntry } from '../../types/content';
import { gapIdsInText } from '../../engine/gapText';
import { normalizeAnswer, sentenceKey } from '../../engine/normalize';
import { recordingBindingErrors } from './narration';
import { lintOptions } from './optionLint';
import { lintQuality } from './qualityLint';

export interface ValidationIssue {
  file: string;
  message: string;
}

function dupes(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out = new Set<string>();
  for (const v of values) (seen.has(v) ? out : seen).add(v);
  return [...out];
}

/** Multiset of words (punctuation tokens included), order-independent. */
function bag(words: readonly string[]): string {
  return [...words].map((w) => w.toLocaleLowerCase('et')).sort().join('\u0001');
}

/**
 * Checks that zod cannot express: answers exist among options, no duplicate
 * options, gap markers match gap definitions, sentence orders use exactly the
 * given tokens, taxonomy ids exist, honest review status, etc.
 */
export function crossCheckExercise(ex: Exercise, taxonomy: { topics: Set<string>; grammar: Set<string> }): string[] {
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);
  const opts = { caseSensitive: ex.answerPolicy.caseSensitive };

  if (!taxonomy.topics.has(ex.topic)) err(`unknown topic "${ex.topic}"`);
  for (const g of ex.grammar) if (!taxonomy.grammar.has(g)) err(`unknown grammar category "${g}"`);

  if ((ex.review.status === 'linguistic_review' || ex.review.status === 'approved') && !ex.review.reviewedBy) {
    err(`review status "${ex.review.status}" requires review.reviewedBy (a real reviewer)`);
  }
  if (ex.source.kind !== 'original' && !ex.source.checkedAt) err('adapted/external source requires source.checkedAt');
  if (ex.source.kind !== 'original' && !ex.source.url) err('adapted/external source requires source.url');

  // Listening: a real, listened ERR segment, or an original script read by machine voices (practice only).
  if (ex.skill === 'kuulamine') {
    const a = ex.audio;
    const sa = ex.synthAudio;
    if (!a && !sa) err('kuulamine needs audio (ERR recording) or synthAudio (machine-voiced script)');
    if (a && sa) err('kuulamine has either audio or synthAudio, not both');
    if (a) {
      if (!(ERR_HOSTS as readonly string[]).includes(new URL(a.url).hostname)) err(`audio.url must point to ERR (${ERR_HOSTS.join(', ')})`);
      if (timecodeSeconds(a.end) <= timecodeSeconds(a.start)) err('audio.end must be after audio.start');
      if (ex.review.status !== 'draft' && ex.review.status !== 'rejected' && !a.listenedBy)
        err(`review status "${ex.review.status}" requires audio.listenedBy (a person who listened to the segment)`);
      if (a.listenedBy && !a.listenedAt) err('audio.listenedBy requires audio.listenedAt');
      if (ex.source.kind !== 'external') err('kuulamine source.kind must be "external" (the ERR programme)');
    }
    if (sa) {
      if (!sa.file.endsWith(`/${ex.id}.mp3`)) err('synthAudio.file must be named after the exercise id');
      const speakers = new Set(Object.keys(sa.voices));
      for (const line of sa.script) if (!speakers.has(line.speaker)) err(`synthAudio.script: speaker "${line.speaker}" has no voice`);
      for (const id of Object.keys(sa.speakerNames ?? {})) if (!speakers.has(id)) err(`synthAudio.speakerNames: unknown speaker "${id}"`);
      if (ex.review.status !== 'draft' && ex.review.status !== 'rejected') {
        if (!sa.listenedBy) err(`review status "${ex.review.status}" requires synthAudio.listenedBy (a person who listened to the recording)`);
        if (!sa.generatedAt) err('synthAudio.generatedAt is required once the audio exists');
      }
      for (const e of recordingBindingErrors(sa, 'synthAudio')) err(e);
      if (ex.source.kind === 'external') err('synthAudio scripts are original or adapted (with licence), not external recordings');
    }
    if (ex.passage) err('kuulamine must not have a passage (a transcript would give the answers away)');
  } else {
    if (ex.audio) err('audio is only allowed for skill kuulamine');
    if (ex.synthAudio) err('synthAudio is only allowed for skill kuulamine');
  }

  // Synthetic narration: reading passages only, and only where hearing the text gives no answer away.
  if (ex.narration) {
    if (ex.skill !== 'lugemine') err('narration is only allowed for skill lugemine');
    if (!(NARRATION_TYPES as readonly string[]).includes(ex.type)) err(`narration is not allowed for type ${ex.type} (it would give answers away)`);
    if (!ex.passage) err('narration needs a passage');
    if (!ex.narration.file.endsWith(`/${ex.id}.mp3`)) err('narration.file must be named after the exercise id');
    for (const e of recordingBindingErrors(ex.narration, 'narration')) err(e);
  }

  const checkTags = (tags: string[] | undefined, where: string) => {
    if (!tags) return;
    for (const tag of tags) if (!taxonomy.grammar.has(tag)) err(where + ': unknown grammar category "' + tag + '"');
    for (const tag of dupes(tags)) err(where + ': duplicate grammar category "' + tag + '"');
  };
  for (const item of ex.items) {
    checkTags(item.grammar, item.id);
    if ('gaps' in item) for (const gap of item.gaps) checkTags(gap.grammar, item.id + '/' + gap.id);
    if ('pairs' in item) for (const pair of item.pairs) checkTags(pair.grammar, item.id + '/' + pair.id);
    if ('statements' in item) for (const st of item.statements) checkTags(st.grammar, item.id + '/' + st.id);
    if ('fixedFirst' in item) for (const p of item.paragraphs) checkTags(p.grammar, item.id + '/' + p.id);
  }

  const itemIds = ex.items.map((i) => i.id);
  for (const d of dupes(itemIds)) err(`duplicate item id "${d}"`);

  switch (ex.type) {
    case 'drag-drop':
    case 'dropdown':
    case 'fill-gaps': {
      const bankWords: string[] = [];
      for (const item of ex.items) {
        const inText = gapIdsInText(item.text);
        const defined = item.gaps.map((g) => g.id);
        for (const d of dupes(inText)) err(`${item.id}: gap {{${d}}} appears twice in text`);
        for (const d of dupes(defined)) err(`${item.id}: duplicate gap id "${d}"`);
        if (inText.length !== defined.length || inText.some((id) => !defined.includes(id))) {
          err(`${item.id}: gaps in text [${inText.join(', ')}] do not match defined gaps [${defined.join(', ')}]`);
        }
        for (const gap of item.gaps) {
          const normAnswers = gap.answers.map((a) => normalizeAnswer(a, opts));
          for (const d of dupes(normAnswers)) err(`${item.id}/${gap.id}: duplicate accepted answer "${d}"`);
          if (gap.classification) {
            if (ex.type !== 'fill-gaps') err(`${item.id}/${gap.id}: classification only allowed for fill-gaps`);
            const wrong = gap.classification.knownIncorrect.map((a) => normalizeAnswer(a, opts));
            for (const d of dupes(wrong)) err(`${item.id}/${gap.id}: duplicate known incorrect answer "${d}"`);
            for (const a of wrong) if (normAnswers.includes(a)) err(`${item.id}/${gap.id}: known incorrect answer overlaps accepted answer "${a}"`);
          }
          if (ex.type === 'dropdown') {
            if (!gap.options || gap.options.length < 2) err(`${item.id}/${gap.id}: dropdown gap needs ≥2 options`);
            else {
              const normOptions = gap.options.map((o) => normalizeAnswer(o, opts));
              const correctOptions = normOptions.filter((o) => normAnswers.includes(o));
              if (correctOptions.length === 0) err(`${item.id}/${gap.id}: no option is a correct answer`);
            }
          } else if (gap.options) {
            err(`${item.id}/${gap.id}: "options" is only allowed for dropdown`);
          }
          bankWords.push(gap.answers[0] as string);
        }
      }
      if (ex.type === 'drag-drop') {
        const all = [...bankWords, ...ex.distractors].map((w) => normalizeAnswer(w, opts));
        for (const d of dupes(all)) err(`word bank contains "${d}" more than once (answers + distractors)`);
        if (ex.distractors.length === 0) err('drag-drop should have at least one distractor');
        // A distractor must not be an accepted answer of any gap, or a "wrong" chip would be marked correct.
        for (const item of ex.items)
          for (const gap of item.gaps)
            for (const dist of ex.distractors)
              if (gap.answers.some((a) => normalizeAnswer(a, opts) === normalizeAnswer(dist, opts)))
                err(`${item.id}/${gap.id}: distractor "${dist}" is an accepted answer`);
      }
      break;
    }
    case 'multiple-choice':
      for (const item of ex.items) {
        const ids = item.options.map((o) => o.id);
        for (const d of dupes(ids)) err(`${item.id}: duplicate option id "${d}"`);
        if (!ids.includes(item.correct)) err(`${item.id}: correct option "${item.correct}" not among options`);
      }
      break;
    case 'sentence-builder':
      for (const item of ex.items) {
        const tokenBag = bag(item.tokens);
        const keys = item.accepted.map(sentenceKey);
        for (const d of dupes(keys)) err(`${item.id}: duplicate accepted sentence "${d}"`);
        if (item.classification) {
          const wrong = item.classification.knownIncorrect.map(sentenceKey);
          for (const w of dupes(wrong)) err(`${item.id}: duplicate known incorrect sentence "${w}"`);
          for (const w of wrong) if (keys.includes(w)) err(`${item.id}: known incorrect sentence overlaps accepted "${w}"`);
          for (const a of item.classification.knownIncorrect) {
            if (bag(a.split(' ')) !== tokenBag) err(`${item.id}: known incorrect "${a}" does not use exactly the given tokens`);
            if (/[.?!]$/.test(a)) err(`${item.id}: known incorrect "${a}" must not contain final punctuation`);
          }
        }
        for (const a of item.accepted) {
          if (bag(a.split(' ')) !== tokenBag) err(`${item.id}: accepted "${a}" does not use exactly the given tokens`);
          if (/[.?!]$/.test(a)) err(`${item.id}: accepted "${a}" must not contain final punctuation`);
        }
      }
      break;
    case 'paragraph-match': {
      const n = ex.passage?.paragraphs.length ?? 0;
      if (n === 0) err('paragraph-match needs a passage');
      if (n > 26) err('paragraph-match supports at most 26 paragraphs');
      for (const item of ex.items) {
        for (const d of dupes(item.statements.map((s) => s.id))) err(`${item.id}: duplicate statement id "${d}"`);
        for (const d of dupes(item.statements.map((s) => s.text.toLocaleLowerCase('et')))) err(`${item.id}: duplicate statement "${d}"`);
        for (const s of item.statements)
          if (s.paragraph > n) err(`${item.id}/${s.id}: paragraph ${s.paragraph} does not exist (passage has ${n})`);
      }
      break;
    }
    case 'paragraph-order':
      // A passage would show the correct order and give the answers away.
      if (ex.passage) err('paragraph-order must not have a passage');
      for (const item of ex.items) {
        for (const d of dupes(item.paragraphs.map((p) => p.id))) err(`${item.id}: duplicate paragraph id "${d}"`);
        if (dupes(item.paragraphs.map((p) => p.text.toLocaleLowerCase('et'))).length > 0) err(`${item.id}: duplicate paragraph text`);
      }
      break;
    case 'true-false':
      for (const item of ex.items) {
        for (const d of dupes(item.statements.map((st) => st.id))) err(`${item.id}: duplicate statement id "${d}"`);
        for (const d of dupes(item.statements.map((st) => st.text.toLocaleLowerCase('et')))) err(`${item.id}: duplicate statement "${d}"`);
        const trues = item.statements.filter((st) => st.answer).length;
        if (item.statements.length >= 4 && (trues === 0 || trues === item.statements.length)) err(`${item.id}: all statements have the same answer`);
      }
      break;
    case 'sentence-bank':
      // The text is in the item; a passage would duplicate it.
      if (ex.passage) err('sentence-bank must not have a passage');
      for (const item of ex.items) {
        const sentenceIds = item.sentences.map((x) => x.id);
        for (const d of dupes(sentenceIds)) err(`${item.id}: duplicate sentence id "${d}"`);
        if (dupes(item.sentences.map((x) => x.text.toLocaleLowerCase('et'))).length > 0) err(`${item.id}: duplicate sentence text`);
        if (item.sentences.length > 26) err(`${item.id}: at most 26 sentences in the bank`);
        if (item.sentences.length <= item.gaps.length) err(`${item.id}: the bank needs at least one extra sentence`);
        for (const d of dupes(item.gaps.map((g) => g.id))) err(`${item.id}: duplicate gap id "${d}"`);
        for (const g of item.gaps) if (!sentenceIds.includes(g.answer)) err(`${item.id}/${g.id}: answer "${g.answer}" is not in the bank`);
        for (const d of dupes(item.gaps.map((g) => g.answer))) err(`${item.id}: sentence "${d}" is the answer to more than one gap`);
        const markers = item.paragraphs.flatMap((p) => gapIdsInText(p));
        for (const d of dupes(markers)) err(`${item.id}: marker {{${d}}} appears more than once`);
        const declared = item.gaps.map((g) => g.id);
        for (const m of markers) if (!declared.includes(m)) err(`${item.id}: marker {{${m}}} has no gap`);
        for (const g of declared) if (!markers.includes(g)) err(`${item.id}: gap "${g}" has no marker in the text`);
        const answersInGapOrder = markers.map((m) => item.gaps.find((g) => g.id === m)?.answer);
        const bankOrder = sentenceIds.filter((id) => answersInGapOrder.includes(id));
        if (bankOrder.length > 2 && bankOrder.join() === answersInGapOrder.join()) err(`${item.id}: the bank lists the answers in gap order; mix it`);
      }
      break;
    case 'matching':
      for (const item of ex.items) {
        for (const d of dupes(item.pairs.map((p) => p.id))) err(`${item.id}: duplicate pair id "${d}"`);
        for (const d of dupes(item.pairs.map((p) => p.left.toLocaleLowerCase('et')))) err(`${item.id}: duplicate left "${d}"`);
        for (const d of dupes(item.pairs.map((p) => p.right.toLocaleLowerCase('et')))) err(`${item.id}: duplicate right "${d}"`);
      }
      break;
  }
  errors.push(...lintOptions(ex).errors);
  return errors;
}

export interface ValidationResult {
  exercises: Exercise[];
  topics: TaxonomyEntry[];
  grammar: TaxonomyEntry[];
  issues: ValidationIssue[];
  warnings: ValidationIssue[];
}

/**
 * Validates all content. `exerciseFiles` maps a file path to its parsed JSON.
 * Folder name must equal the exercise skill, file name must equal the id.
 */
export function validateContent(
  exerciseFiles: Record<string, unknown>,
  topicsRaw: unknown,
  grammarRaw: unknown,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const parseTax = (raw: unknown, file: string): TaxonomyEntry[] => {
    const r = taxonomySchema.safeParse(raw);
    if (!r.success) {
      issues.push({ file, message: r.error.message });
      return [];
    }
    for (const d of dupes(r.data.map((t) => t.id))) issues.push({ file, message: `duplicate id "${d}"` });
    return r.data;
  };
  const topics = parseTax(topicsRaw, 'data/taxonomy/topics.json');
  const grammar = parseTax(grammarRaw, 'data/taxonomy/grammar.json');
  const tax = { topics: new Set(topics.map((t) => t.id)), grammar: new Set(grammar.map((g) => g.id)) };

  const exercises: Exercise[] = [];
  const seenIds = new Map<string, string>();
  const duplicateIds = new Set<string>();
  for (const [file, raw] of Object.entries(exerciseFiles).sort(([a], [b]) => a.localeCompare(b))) {
    const parsed = exerciseSchema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        issues.push({ file, message: `${issue.path.join('.') || '(root)'}: ${issue.message}` });
      continue;
    }
    const ex = parsed.data;
    const prev = seenIds.get(ex.id);
    if (prev) {
      // Both copies are withdrawn: which one "wins" would otherwise depend on file order.
      duplicateIds.add(ex.id);
      issues.push({ file, message: `duplicate exercise id "${ex.id}" (also in ${prev})` });
      issues.push({ file: prev, message: `duplicate exercise id "${ex.id}" (also in ${file})` });
    }
    seenIds.set(ex.id, file);

    const parts = file.split('/');
    const fileName = parts.at(-1)?.replace(/\.json$/, '');
    const folder = parts.at(-2);
    if (fileName !== ex.id) issues.push({ file, message: `file name must equal id "${ex.id}"` });
    if (folder !== ex.skill) issues.push({ file, message: `folder "${folder}" must equal skill "${ex.skill}"` });

    for (const message of crossCheckExercise(ex, tax)) issues.push({ file, message });
    for (const message of lintOptions(ex).warnings) warnings.push({ file, message });
    for (const message of lintQuality(ex)) warnings.push({ file, message });
    exercises.push(ex);
  }
  return { exercises: exercises.filter((e) => !duplicateIds.has(e.id)), topics, grammar, issues, warnings };
}
