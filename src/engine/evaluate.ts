import type { Exercise, Localized, Reference } from '../types/content';
import { parseGapText } from './gapText';
import { capitalizeFirst, formatSentence, isAccepted, sentenceKey } from './normalize';

export type SlotStatus = 'correct' | 'incorrect' | 'unanswered' | 'unverified';

/** Answers keyed by slot key (see slotKeys). null/"" = not answered. */
export type Responses = Record<string, string | null | undefined>;

export interface SlotResult {
  /** Unique within the exercise: "itemId" or "itemId:gapId". */
  key: string;
  itemId: string;
  /** Effective tags at assessment time; absent on legacy/custom results. */
  grammar?: string[];
  status: SlotStatus;
  /** What the learner answered, in display form. */
  given: string | null;
  /** Correct answer(s) in display form; first is canonical. */
  expected: string[];
  /** Short context shown in result lists and in Minu vead. */
  context: string;
  explanation: Localized;
  hint?: Localized;
  example?: string;
  references?: Reference[];
}

export interface Summary {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** Non-empty answer not classified by author; excluded from assessed score. */
  unverified: number;
  /** Slots with known outcomes (includes unanswered). */
  assessed: number;
  /** 0–100 of assessed slots, rounded. */
  percent: number;
}

function status(given: string | null | undefined, ok: boolean): SlotStatus {
  if (given == null || given.trim() === '') return 'unanswered';
  return ok ? 'correct' : 'incorrect';
}

/** For opt-in free-text questions, unlisted responses are not assumed grammatically wrong. */
function classifyTyped(
  given: string | null | undefined,
  accepted: boolean,
  knownIncorrect: readonly string[] | undefined,
  matchesKnownIncorrect: (given: string, variants: readonly string[]) => boolean,
): SlotStatus {
  if (given == null || given.trim() === '') return 'unanswered';
  if (accepted) return 'correct';
  if (!knownIncorrect) return 'incorrect'; // legacy behaviour for unannotated materials
  return matchesKnownIncorrect(given, knownIncorrect) ? 'incorrect' : 'unverified';
}

export const slotKey = (itemId: string, subId?: string) => (subId ? `${itemId}:${subId}` : itemId);

/** Evaluates every answer slot of an exercise. Pure: no React, no storage. */
export function evaluateExercise(exercise: Exercise, responses: Responses): SlotResult[] {
  const options = { caseSensitive: exercise.answerPolicy.caseSensitive };

  switch (exercise.type) {
    case 'drag-drop':
    case 'dropdown':
    case 'fill-gaps':
      return exercise.items.flatMap((item) =>
        item.gaps.map((gap) => {
          const key = slotKey(item.id, gap.id);
          const given = responses[key] ?? null;
          return {
            key,
            itemId: item.id,
            grammar: gap.grammar ?? item.grammar ?? exercise.grammar,
            status: exGapStatus(exercise.type, given, gap.answers, gap.classification?.knownIncorrect, options),
            given,
            expected: gap.answers,
            context: item.text.replace(`{{${gap.id}}}`, '___').replace(/\{\{[^}]+\}\}/g, '…'),
            explanation: gap.explanation,
            hint: gap.hint,
            example: gap.example,
            references: gap.references,
          };
        }),
      );

    case 'multiple-choice':
      return exercise.items.map((item) => {
        const given = responses[item.id] ?? null;
        const chosen = item.options.find((o) => o.id === given);
        const correct = item.options.find((o) => o.id === item.correct);
        return {
          key: item.id,
          itemId: item.id,
          grammar: item.grammar ?? exercise.grammar,
          status: status(given, given === item.correct),
          given: chosen ? chosen.text : null,
          expected: correct ? [correct.text] : [],
          context: item.prompt,
          explanation: item.explanation,
          hint: item.hint,
          example: item.example,
          references: item.references,
        };
      });

    case 'sentence-builder':
      return exercise.items.map((item) => {
        const given = responses[item.id] ?? null;
        const ok = given != null && item.accepted.some((a) => sentenceKey(a) === sentenceKey(given));
        return {
          key: item.id,
          itemId: item.id,
          grammar: item.grammar ?? exercise.grammar,
          status: classifyTyped(given, ok, item.classification?.knownIncorrect, (v, variants) => variants.some((a) => sentenceKey(a) === sentenceKey(v))),
          given: given ? capitalizeFirst(given) + item.punctuation : null,
          // Display form: restore token case (proper nouns), capitalise, add final punctuation.
          expected: item.accepted.map((a) =>
            formatSentence(
              a.split(' ').map((w) => item.tokens.find((t) => t.toLocaleLowerCase('et') === w.toLocaleLowerCase('et')) ?? w),
              item.punctuation,
            ),
          ),
          context: item.tokens.join(' / '),
          explanation: item.explanation,
          hint: item.hint,
          example: item.example,
          references: item.references,
        };
      });

    case 'matching':
      return exercise.items.flatMap((item) =>
        item.pairs.map((pair) => {
          const key = slotKey(item.id, pair.id);
          const given = responses[key] ?? null;
          const chosen = item.pairs.find((p) => p.id === given);
          return {
            key,
            itemId: item.id,
            grammar: pair.grammar ?? item.grammar ?? exercise.grammar,
            status: status(given, given === pair.id),
            given: chosen ? chosen.right : null,
            expected: [pair.right],
            context: pair.left,
            explanation: pair.explanation,
            hint: pair.hint,
            example: pair.example,
            references: pair.references,
          };
        }),
      );

    case 'paragraph-match':
      return exercise.items.flatMap((item) =>
        item.statements.map((st) => {
          const key = slotKey(item.id, st.id);
          const given = responses[key] ?? null;
          return {
            key,
            itemId: item.id,
            grammar: st.grammar ?? item.grammar ?? exercise.grammar,
            status: status(given, given === String(st.paragraph)),
            given: given ? (given === '0' ? '—' : paragraphLabel(Number(given))) : null,
            expected: [st.paragraph === 0 ? '—' : paragraphLabel(st.paragraph)],
            context: st.text,
            explanation: st.explanation,
            hint: st.hint,
            example: st.example,
            references: st.references,
          };
        }),
      );

    case 'paragraph-order':
      return exercise.items.flatMap((item) =>
        item.paragraphs.flatMap((p, index) => {
          if (index === 0 && item.fixedFirst) return [];
          const key = slotKey(item.id, p.id);
          const given = responses[key] ?? null;
          return [
            {
              key,
              itemId: item.id,
              grammar: p.grammar ?? item.grammar ?? exercise.grammar,
              status: status(given, given === String(index + 1)),
              given,
              expected: [String(index + 1)],
              context: excerpt(p.text),
              explanation: p.explanation,
              hint: p.hint,
              example: p.example,
              references: p.references,
            },
          ];
        }),
      );

    case 'true-false':
      return exercise.items.flatMap((item) =>
        item.statements.map((st) => {
          const key = slotKey(item.id, st.id);
          const given = responses[key] ?? null;
          return {
            key,
            itemId: item.id,
            grammar: st.grammar ?? item.grammar ?? exercise.grammar,
            status: status(given, given === String(st.answer)),
            given: given === 'true' || given === 'false' ? trueFalseLabel(given === 'true') : given,
            expected: [trueFalseLabel(st.answer)],
            context: st.text,
            explanation: st.explanation,
            hint: st.hint,
            example: st.example,
            references: st.references,
          };
        }),
      );

    case 'sentence-bank':
      return exercise.items.flatMap((item) => {
        const label = (id: string | null) => {
          const i = item.sentences.findIndex((s) => s.id === id);
          return i < 0 ? id : `${paragraphLabel(i + 1)}: ${excerpt(item.sentences[i]!.text, 60)}`;
        };
        return item.gaps.map((gap) => {
          const key = slotKey(item.id, gap.id);
          const given = responses[key] ?? null;
          return {
            key,
            itemId: item.id,
            grammar: gap.grammar ?? item.grammar ?? exercise.grammar,
            status: status(given, given === gap.answer),
            given: given ? label(given) : null,
            expected: [label(gap.answer) ?? gap.answer],
            context: gapContext(item.paragraphs, gap.id),
            explanation: gap.explanation,
            hint: gap.hint,
            example: gap.example,
            references: gap.references,
          };
        });
      });
  }
}

/** Display form of a true/false answer (content language is Estonian). */
export function trueFalseLabel(value: boolean): string {
  return value ? 'õige' : 'vale';
}

/** The words around a gap in a long text: "… end of previous sentence ___ start of next …". */
export function gapContext(paragraphs: readonly string[], gapId: string, radius = 50): string {
  const para = paragraphs.find((p) => p.includes(`{{${gapId}}}`)) ?? '';
  const flat = parseGapText(para)
    .map((seg) => (seg.kind === 'text' ? seg.value : seg.id === gapId ? '___' : '…'))
    .join('');
  const at = flat.indexOf('___');
  const start = Math.max(0, at - radius);
  const end = Math.min(flat.length, at + 3 + radius);
  return (start > 0 ? '… ' : '') + flat.slice(start, end).trim() + (end < flat.length ? ' …' : '');
}

/** 1 → "A", 2 → "B", … (paragraph labels in reading tasks). */
export function paragraphLabel(n: number): string {
  return Number.isInteger(n) && n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : '?';
}

/** First words of a paragraph for result lists and Minu vead. */
export function excerpt(text: string, max = 80): string {
  return text.length <= max ? text : text.slice(0, text.lastIndexOf(' ', max) > 0 ? text.lastIndexOf(' ', max) : max) + ' …';
}

/** Only free-form fill-gaps opt into classification. Choice tasks remain binary. */
function exGapStatus(type: Exercise['type'], given: string | null | undefined, accepted: readonly string[], knownIncorrect: readonly string[] | undefined, options: { caseSensitive: boolean }): SlotStatus {
  return classifyTyped(given, given != null && isAccepted(given, accepted, options), type === 'fill-gaps' ? knownIncorrect : undefined, (v, variants) => isAccepted(v, variants, options));
}

export function summarize(results: readonly SlotResult[]): Summary {
  const total = results.length;
  const correct = results.filter((r) => r.status === 'correct').length;
  const unanswered = results.filter((r) => r.status === 'unanswered').length;
  const unverified = results.filter((r) => r.status === 'unverified').length;
  const assessed = total - unverified;
  return {
    total,
    correct,
    unanswered,
    incorrect: assessed - correct - unanswered,
    unverified,
    assessed,
    percent: assessed === 0 ? 0 : Math.round((correct / assessed) * 100),
  };
}
