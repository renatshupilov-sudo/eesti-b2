import type { Exercise, ExerciseType } from '../types/content';
import type { Responses, SlotResult, SlotStatus } from '../engine/evaluate';

export interface ExerciseViewProps<T extends ExerciseType> {
  exercise: Extract<Exercise, { type: T }>;
  responses: Responses;
  onChange: (key: string, value: string | null) => void;
  /** After "Kontrolli": inputs are locked and coloured. */
  checked: boolean;
  results: ReadonlyMap<string, SlotResult> | null;
  /** Seed for shuffling options; changes on "Proovi uuesti". */
  seed: number;
}

export function statusClasses(status: SlotStatus | undefined): string {
  switch (status) {
    case 'correct':
      return 'border-green-600 bg-green-50 text-green-900 dark:border-green-500 dark:bg-green-950 dark:text-green-100';
    case 'incorrect':
      return 'border-red-600 bg-red-50 text-red-900 dark:border-red-500 dark:bg-red-950 dark:text-red-100';
    case 'unverified':
      return 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-100';
    case 'unanswered':
      return 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400 dark:bg-amber-950 dark:text-amber-100';
    default:
      return '';
  }
}

/** Icon + text, so status never relies on colour alone. */
export function statusMark(status: SlotStatus | undefined): string {
  if (status === 'correct') return '✓';
  if (status === 'incorrect') return '✗';
  if (status === 'unverified') return '≈';
  if (status === 'unanswered') return '?';
  return '';
}
