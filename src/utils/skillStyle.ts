import type { Skill } from '../types/content';

/** Colour concept: blue = reading, green = listening, orange = writing, violet = grammar & vocabulary. */
export const skillAccent: Record<Skill, { bar: string; badge: string; text: string }> = {
  lugemine: {
    bar: 'bg-blue-600',
    badge: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
    text: 'text-blue-700 dark:text-blue-300',
  },
  kuulamine: {
    bar: 'bg-emerald-600',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  kirjutamine: {
    bar: 'bg-orange-500',
    badge: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
    text: 'text-orange-700 dark:text-orange-300',
  },
  grammatika: {
    bar: 'bg-violet-600',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
    text: 'text-violet-700 dark:text-violet-300',
  },
  sonavara: {
    bar: 'bg-violet-600',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
    text: 'text-violet-700 dark:text-violet-300',
  },
};
