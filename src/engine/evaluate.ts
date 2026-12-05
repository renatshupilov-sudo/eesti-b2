import type { Exercise, Localized, Reference } from '../types/content';
import { capitalizeFirst, formatSentence, isAccepted, sentenceKey } from './normalize';

export type SlotStatus = 'correct' | 'incorrect' | 'unanswered';

/** Answers keyed by slot key (see slotKeys). null/"" = not answered. */
export type Responses = Record<string, string | null | undefined>;

export interface SlotResult {
  /** Unique within the exercise: "itemId" or "itemId:gapId". */
  key: string;
  itemId: string;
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
  /** 0–100, rounded. */
  percent: number;
}

function status(given: string | null | undefined, ok: boolean): SlotStatus {
  if (given == null || given.trim() === '') return 'unanswered';
  return ok ? 'correct' : 'incorrect';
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
            status: status(given, given != null && isAccepted(given, gap.answers, options)),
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
          status: status(given, ok),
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
  }
}

export function summarize(results: readonly SlotResult[]): Summary {
  const total = results.length;
  const correct = results.filter((r) => r.status === 'correct').length;
  const unanswered = results.filter((r) => r.status === 'unanswered').length;
  return {
    total,
    correct,
    unanswered,
    incorrect: total - correct - unanswered,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
  };
}
