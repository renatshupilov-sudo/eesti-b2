import { z } from 'zod';

export const REVIEW_NOTES_KEY = 'eesti-b2:review-notes:v1';
export const reviewNoteSchema = z.object({
  kind: z.enum(['exercise', 'writing']),
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  version: z.number().int().positive(),
  decision: z.enum(['sobib', 'vajab parandust']),
  comment: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type ReviewNote = z.infer<typeof reviewNoteSchema>;
export type ReviewTarget = Pick<ReviewNote, 'kind' | 'id' | 'version'>;
export const reviewKey = (n: Pick<ReviewNote, 'kind' | 'id'>) => n.kind + ':' + n.id;
export const reviewNotesSchema = z.object({
  version: z.literal(1),
  notes: z.array(reviewNoteSchema),
}).refine(value => new Set(value.notes.map(reviewKey)).size === value.notes.length, 'Duplicate review note');
export type ReviewNotes = z.infer<typeof reviewNotesSchema>;
export function parseReviewNotes(raw: unknown): ReviewNotes | null {
  const parsed = reviewNotesSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
export function loadReviewNotes(storage?: Storage): { data: ReviewNotes; failed: boolean } {
  const empty: ReviewNotes = { version: 1, notes: [] };
  try {
    const raw = (storage ?? localStorage).getItem(REVIEW_NOTES_KEY);
    if (raw === null) return { data: empty, failed: false };
    const data = parseReviewNotes(JSON.parse(raw));
    return data ? { data, failed: false } : { data: empty, failed: true };
  } catch { return { data: empty, failed: true }; }
}
export function reviewState(target: ReviewTarget, note?: ReviewNote): 'unseen' | 'stale' | 'current' {
  if (!note || reviewKey(note) !== reviewKey(target)) return 'unseen';
  return note.version === target.version ? 'current' : 'stale';
}
export function saveReviewNote(note: ReviewNote, storage?: Storage): ReviewNotes | null {
  try {
    const store = storage ?? localStorage;
    const loaded = loadReviewNotes(store);
    if (loaded.failed) return null; // Never overwrite unreadable review notes.
    const parsed = reviewNoteSchema.parse(note);
    const data = reviewNotesSchema.parse({ version: 1, notes: [...loaded.data.notes.filter(n => reviewKey(n) !== reviewKey(parsed)), parsed] });
    store.setItem(REVIEW_NOTES_KEY, JSON.stringify(data));
    return data;
  } catch { return null; }
}
/** Export plain comments as indented code blocks, not active Markdown/HTML. */
export function reviewMarkdown(data: ReviewNotes, targets: readonly ReviewTarget[]): string {
  const lines = ['# Eesti B2 – ülevaatuse märkused', '', 'Local reviewer notes only. Content status is unchanged; changes require a PR.', ''];
  for (const note of [...data.notes].sort((a,b) => reviewKey(a).localeCompare(reviewKey(b)))) {
    const target = targets.find(t => reviewKey(t) === reviewKey(note));
    const state = target ? reviewState(target, note) : 'not in queue';
    lines.push('## ' + note.id, '', '- Kind: ' + note.kind, '- Version: ' + note.version,
      '- Decision: ' + note.decision, '- State: ' + state + (target ? ' (current version: ' + target.version + ')' : ''), '- Updated: ' + note.updatedAt, '', 'Comment:', '', ...note.comment.split(/\r?\n/).map(line => '    ' + line), '');
  }
  return lines.join('\n');
}

/** Return the exact unreadable value, including an empty string. Never export a
 * valid envelope as corrupt, or confuse an inaccessible store with corruption. */
export function readCorruptReviewNotes(storage?: Storage): string | null {
  try {
    const raw = (storage ?? localStorage).getItem(REVIEW_NOTES_KEY);
    if (raw === null) return null;
    try { if (parseReviewNotes(JSON.parse(raw))) return null; } catch { /* malformed JSON */ }
    return raw;
  } catch { return null; }
}

/** Only clear the same unreadable value that was offered for download.
 * The caller must obtain explicit confirmation after requesting the download. */
export function clearCorruptReviewNotes(expected: string, storage?: Storage): boolean {
  try {
    const store = storage ?? localStorage;
    if (readCorruptReviewNotes(store) !== expected) return false;
    store.removeItem(REVIEW_NOTES_KEY);
    return store.getItem(REVIEW_NOTES_KEY) === null;
  } catch { return false; }
}
