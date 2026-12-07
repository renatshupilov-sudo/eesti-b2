/**
 * Content model for all learning materials.
 *
 * The zod schemas below are the single source of truth: TypeScript types are
 * inferred from them, the app parses JSON with them at load time, and
 * `npm run validate:data` (also run in CI and before every build) uses them
 * together with the cross-field checks in `src/services/content/validate.ts`.
 * See docs/CONTENT_SCHEMA.md for the human-readable description.
 */
import { z } from 'zod';

export const LANGS = ['et', 'ru'] as const;
export type Lang = (typeof LANGS)[number];

export const localized = z.object({
  et: z.string().min(1),
  ru: z.string().min(1),
});
export type Localized = z.infer<typeof localized>;

export const SKILLS = ['lugemine', 'kuulamine', 'kirjutamine', 'grammatika', 'sonavara'] as const;
export const skillSchema = z.enum(SKILLS);
export type Skill = z.infer<typeof skillSchema>;

export const LEVELS = ['B1+', 'B2', 'B2+'] as const;
export const levelSchema = z.enum(LEVELS);
export type Level = z.infer<typeof levelSchema>;

export const EXERCISE_TYPES = [
  'drag-drop',
  'dropdown',
  'multiple-choice',
  'fill-gaps',
  'sentence-builder',
  'matching',
  'paragraph-match',
  'paragraph-order',
  'true-false',
  'sentence-bank',
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const REVIEW_STATUSES = ['draft', 'validated', 'linguistic_review', 'approved', 'rejected'] as const;

/** External links are only allowed to trusted, known hosts (see docs/SOURCES.md). */
export const ALLOWED_LINK_HOSTS = [
  'sonaveeb.ee',
  'eki.ee',
  'www.eki.ee',
  'keeleabi.eki.ee',
  'teatmik.eki.ee',
  'arhiiv.eki.ee',
  'ekilex.ee',
  'harno.ee',
  'www.harno.ee',
  'eis.harno.ee',
  'err.ee',
  'www.err.ee',
  'jupiter.err.ee',
  'novaator.err.ee',
  'vikerraadio.err.ee',
  'etv.err.ee',
] as const;

export const safeUrl = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && (ALLOWED_LINK_HOSTS as readonly string[]).includes(url.hostname);
    } catch {
      return false;
    }
  }, 'URL must be https and point to an allowed host (ALLOWED_LINK_HOSTS)');

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const sourceSchema = z.object({
  kind: z.enum(['original', 'adapted', 'external']),
  /** Human-readable name, e.g. "Eesti B2 originaalsisu" or a programme title. */
  name: z.string().min(1),
  url: safeUrl.optional(),
  /** Required for adapted/external material: when the source was last checked. */
  checkedAt: isoDate.optional(),
});

export type Source = z.infer<typeof sourceSchema>;

export const licenseSchema = z.object({
  /** SPDX id where one exists, otherwise a project-local id. */
  id: z.string().min(1),
  note: z.string().optional(),
});

export const reviewSchema = z.object({
  status: z.enum(REVIEW_STATUSES),
  /** Who reviewed. Must be a real person for linguistic_review/approved. */
  reviewedBy: z.string().optional(),
  date: isoDate.optional(),
  note: z.string().optional(),
});

/** A reference to an authoritative explanation. Sõnaveeb links are built from the lemma. */
export const referenceSchema = z.union([
  z.object({ sonaveeb: z.string().min(1) }),
  z.object({ label: z.string().min(1), url: safeUrl }),
]);
export type Reference = z.infer<typeof referenceSchema>;

/** Per-answer feedback, shown after "Kontrolli". */
export const feedbackFields = {
  explanation: localized,
  hint: localized.optional(),
  example: z.string().optional(),
  references: z.array(referenceSchema).optional(),
};

/** Opt-in classification: unknown free-text responses are unverified, never auto-accepted. */
const answerClassificationSchema = z.object({
  /** Explicitly authored incorrect forms; all other unmatched forms need review. */
  knownIncorrect: z.array(z.string().min(1)).min(1),
});

const gapSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  /** Accepted answers. The first one is the canonical answer shown to the learner. */
  answers: z.array(z.string().min(1)).min(1),
  /** Dictionary/base form shown next to a typed gap, e.g. "Tallinn". */
  base: z.string().optional(),
  /** Only fill-gaps may opt into distinguishing known errors from unverified answers. */
  classification: answerClassificationSchema.optional(),
  /** Dropdown only: options for this gap (must include every accepted answer). */
  options: z.array(z.string().min(1)).optional(),
  ...feedbackFields,
});
export type Gap = z.infer<typeof gapSchema>;

const gapItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  /** Text with gap markers: "Mul on kaks {{g1}} ja üks õde." */
  text: z.string().min(1),
  gaps: z.array(gapSchema).min(1),
});
export type GapItem = z.infer<typeof gapItemSchema>;

const mcItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  prompt: z.string().min(1),
  options: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(2),
  correct: z.string().min(1),
  ...feedbackFields,
});
export type McItem = z.infer<typeof mcItemSchema>;

const sentenceItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  /** Words to arrange. Lower-case except proper nouns; "," is its own token. */
  tokens: z.array(z.string().min(1)).min(2),
  /** Every word order accepted as correct (lower-case, words separated by spaces). */
  accepted: z.array(z.string().min(1)).min(1),
  /** Explicit known incorrect word orders; unknown orders are unverified. */
  classification: answerClassificationSchema.optional(),
  /** Sentence-final punctuation added automatically. */
  punctuation: z.enum(['.', '?', '!']),
  translation: localized.optional(),
  ...feedbackFields,
});
export type SentenceItem = z.infer<typeof sentenceItemSchema>;

const matchingItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  pairs: z
    .array(
      z.object({
        id: z.string().min(1),
        grammar: z.array(z.string().min(1)).optional(),
        left: z.string().min(1),
        right: z.string().min(1),
        ...feedbackFields,
      }),
    )
    .min(2),
});
export type MatchingItem = z.infer<typeof matchingItemSchema>;

/** Statement ↔ paragraph (B2 reading task 2). `paragraph` is 1-based in exercise.passage; 0 means no matching paragraph. */
const paragraphMatchItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  statements: z
    .array(z.object({ id: z.string().min(1), grammar: z.array(z.string().min(1)).optional(), text: z.string().min(1), paragraph: z.number().int().nonnegative(), ...feedbackFields }))
    .min(2),
});
export type ParagraphMatchItem = z.infer<typeof paragraphMatchItemSchema>;

/** Restore paragraph order (B2 reading task 4). `paragraphs` are listed in the correct order. */
const paragraphOrderItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  /** Shown first and not asked: gives the learner a starting point. */
  fixedFirst: z.boolean().default(true),
  paragraphs: z.array(z.object({ id: z.string().min(1), grammar: z.array(z.string().min(1)).optional(), text: z.string().min(1), ...feedbackFields })).min(3),
});
export type ParagraphOrderItem = z.infer<typeof paragraphOrderItemSchema>;

/** Õige / vale (B2 listening task 4; practised on a reading passage until real audio exists). */
const trueFalseItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  statements: z.array(z.object({ id: z.string().min(1), grammar: z.array(z.string().min(1)).optional(), text: z.string().min(1), answer: z.boolean(), ...feedbackFields })).min(2),
});
export type TrueFalseItem = z.infer<typeof trueFalseItemSchema>;

/**
 * Sentence bank (B2 reading task 4 per harno.ee): a text with {{gN}} markers and
 * a lettered bank of sentences, one more than there are gaps. Bank order is the
 * display order (A, B, C…), so authors list it mixed, not in gap order.
 */
const sentenceBankItemSchema = z.object({
  id: z.string().min(1),
  grammar: z.array(z.string().min(1)).optional(),
  paragraphs: z.array(z.string().min(1)).min(1),
  sentences: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(3),
  gaps: z.array(z.object({ id: z.string().min(1), grammar: z.array(z.string().min(1)).optional(), answer: z.string().min(1), ...feedbackFields })).min(2),
});
export type SentenceBankItem = z.infer<typeof sentenceBankItemSchema>;

/** "mm:ss" or "h:mm:ss" position in a recording. */
export const timecode = z.string().regex(/^(\d{1,2}:)?\d{1,2}:\d{2}$/, 'Expected mm:ss or h:mm:ss');

/** ERR hosts a listening task may point to. */
export const ERR_HOSTS = ['err.ee', 'www.err.ee', 'jupiter.err.ee', 'vikerraadio.err.ee', 'etv.err.ee', 'novaator.err.ee'] as const;

/**
 * A real ERR recording for a listening task. The app only links to it (no
 * embedding until ERR's terms are verified, see docs/SOURCES.md). A task is
 * written only after a person has listened to the segment: `listenedBy`.
 */
export const audioSchema = z.object({
  provider: z.literal('err'),
  url: safeUrl,
  programme: z.string().min(1),
  /** Air date of the episode. */
  aired: isoDate,
  /** The segment the questions are about. */
  start: timecode,
  end: timecode,
  /** Who listened to the segment and checked the questions against it. Required unless draft. */
  listenedBy: z.string().optional(),
  listenedAt: isoDate.optional(),
});
export type Audio = z.infer<typeof audioSchema>;

/** Exercise types whose passage may be read aloud without giving answers away. */
export const NARRATION_TYPES = ['multiple-choice', 'true-false', 'paragraph-match'] as const;

/**
 * Synthetic (TTS) narration of a reading passage. A machine voice, not exam
 * audio: the player says so. `textSha256` is the SHA-256 of narrationText()
 * so a later text edit fails validation until the audio is regenerated.
 */
export const narrationSchema = z.object({
  /** Path under public/, e.g. audio/lugemine/<exercise-id>.mp3 */
  file: z.string().regex(/^audio\/lugemine\/[a-z0-9]+(-[a-z0-9]+)*\.mp3$/, 'Expected audio/lugemine/<id>.mp3'),
  engine: z.literal('piper'),
  model: z.string().min(1),
  voice: z.string().min(1),
  textSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest'),
  /** Playback speed used when generating (1 = normal). */
  speed: z.number().min(0.5).max(1.5).default(1),
  generatedAt: isoDate,
  /** SHA-256 of the MP3 file as generated (checked against public/ by validate:data). */
  audioSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest').optional(),
  /** SHA-256 of the synthesis settings (engine, model, voices, speed, text hash); see synthConfigText. */
  configSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest').optional(),
  /** audioSha256 of the recording the listener actually heard; must equal audioSha256. */
  listenedAudioSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest').optional(),
  /** A person who listened to the whole recording and checked it against the text. */
  listenedBy: z.string().optional(),
  listenedAt: isoDate.optional(),
});
export type Narration = z.infer<typeof narrationSchema>;

/** Piper et_EE-news-medium speakers. */
export const TTS_VOICES = ['Albert', 'Kalev', 'Mari', 'Vesta'] as const;

/**
 * Synthetic listening (practice only): an original script read by machine
 * voices, one voice per speaker. The transcript is shown only after checking.
 * `scriptSha256` = SHA-256 of dialogueText(); a script edit fails validation
 * until the audio is regenerated.
 */
export const synthAudioSchema = z.object({
  /** Path under public/, e.g. audio/kuulamine/<exercise-id>.mp3 */
  file: z.string().regex(/^audio\/kuulamine\/[a-z0-9]+(-[a-z0-9]+)*\.mp3$/, 'Expected audio/kuulamine/<id>.mp3'),
  engine: z.literal('piper'),
  model: z.string().min(1),
  /** Speaker id → voice. */
  voices: z.record(z.string().regex(/^[A-Z]$/, 'speaker id is one capital letter'), z.enum(TTS_VOICES)),
  /** Optional display names for speakers in the transcript (e.g. "Saatejuht"). */
  speakerNames: z.record(z.string(), z.string().min(1)).optional(),
  script: z.array(z.object({ speaker: z.string().min(1), text: z.string().min(1) })).min(1),
  /** Playback speed used when generating (1 = normal). */
  speed: z.number().min(0.5).max(1.5).default(1),
  scriptSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest'),
  generatedAt: isoDate.optional(),
  /** SHA-256 of the MP3 file as generated (checked against public/ by validate:data). */
  audioSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest').optional(),
  /** SHA-256 of the synthesis settings (engine, model, voices, speed, text hash); see synthConfigText. */
  configSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest').optional(),
  /** audioSha256 of the recording the listener actually heard; must equal audioSha256. */
  listenedAudioSha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a SHA-256 hex digest').optional(),
  /** A person who listened to the whole recording and checked it against the script and the questions. */
  listenedBy: z.string().optional(),
  listenedAt: isoDate.optional(),
});
export type SynthAudio = z.infer<typeof synthAudioSchema>;

/** Seconds from a timecode ("1:02:03" → 3723). */
export function timecodeSeconds(tc: string): number {
  return tc.split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
}

const passageSchema = z.object({
  title: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(1),
});

const baseExercise = {
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id must be kebab-case'),
  version: z.number().int().positive(),
  title: localized,
  instruction: localized,
  skill: skillSchema,
  /** Topic id from data/taxonomy/topics.json */
  topic: z.string().min(1),
  level: levelSchema,
  /** Grammar category ids from data/taxonomy/grammar.json (may be empty). */
  grammar: z.array(z.string().min(1)),
  passage: passageSchema.optional(),
  /** Listening tasks (skill kuulamine) only. */
  audio: audioSchema.optional(),
  /** Listening practice with machine voices (instead of an ERR recording). */
  synthAudio: synthAudioSchema.optional(),
  /** Reading tasks only: synthetic narration of the passage. */
  narration: narrationSchema.optional(),
  answerPolicy: z
    .object({
      /** Whether upper/lower case matters (e.g. proper nouns). Default false. */
      caseSensitive: z.boolean().default(false),
    })
    .default({ caseSensitive: false }),
  source: sourceSchema,
  license: licenseSchema,
  review: reviewSchema,
};

export const exerciseSchema = z.discriminatedUnion('type', [
  z.object({ ...baseExercise, type: z.literal('drag-drop'), items: z.array(gapItemSchema).min(1), distractors: z.array(z.string().min(1)) }),
  z.object({ ...baseExercise, type: z.literal('dropdown'), items: z.array(gapItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('fill-gaps'), items: z.array(gapItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('multiple-choice'), items: z.array(mcItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('sentence-builder'), items: z.array(sentenceItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('matching'), items: z.array(matchingItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('paragraph-match'), items: z.array(paragraphMatchItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('paragraph-order'), items: z.array(paragraphOrderItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('true-false'), items: z.array(trueFalseItemSchema).min(1) }),
  z.object({ ...baseExercise, type: z.literal('sentence-bank'), items: z.array(sentenceBankItemSchema).min(1) }),
]);

export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseOf<T extends ExerciseType> = Extract<Exercise, { type: T }>;
export type GapExercise = ExerciseOf<'drag-drop' | 'dropdown' | 'fill-gaps'>;

export const taxonomyEntrySchema = z.object({ id: z.string().min(1), name: localized });
export const taxonomySchema = z.array(taxonomyEntrySchema).min(1);
export type TaxonomyEntry = z.infer<typeof taxonomyEntrySchema>;
