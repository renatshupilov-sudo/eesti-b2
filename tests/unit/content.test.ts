import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateContent } from '../../src/services/content/validate';
import { exercises } from '../../src/services/content';
import { EXERCISE_TYPES } from '../../src/types/content';

const root = join(__dirname, '..', '..');
const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const topics = read('data/taxonomy/topics.json');
const grammar = read('data/taxonomy/grammar.json');

function loadAll(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const dir of ['lugemine', 'kuulamine', 'kirjutamine', 'grammatika', 'sonavara']) {
    if (!existsSync(join(root, 'data', dir))) continue; // empty folders are not stored in git
    for (const f of readdirSync(join(root, 'data', dir)).filter((n) => n.endsWith('.json'))) {
      out[`data/${dir}/${f}`] = read(`data/${dir}/${f}`);
    }
  }
  return out;
}

describe('real content in /data', () => {
  const files = loadAll();
  const result = validateContent(files, topics, grammar);

  it('has no validation issues', () => {
    expect(result.issues).toEqual([]);
  });

  it('has at least two sets for each of the six exercise types', () => {
    for (const type of EXERCISE_TYPES) {
      expect(result.exercises.filter((e) => e.type === type).length, type).toBeGreaterThanOrEqual(2);
    }
  });

  it('never claims linguistic review or approval without a reviewer', () => {
    for (const e of result.exercises) {
      if (e.review.status === 'linguistic_review' || e.review.status === 'approved') expect(e.review.reviewedBy).toBeTruthy();
    }
  });

  it('is exposed by the app registry', () => {
    const published = Object.values(files).filter((file) => {
      const status = (file as { review: { status: string } }).review.status;
      return status !== 'draft' && status !== 'rejected';
    });
    expect(exercises.length).toBe(published.length);
  });
});

describe('validator catches broken content', () => {
  const good = read('data/grammatika/tais-ja-osasihitis.json');
  const check = (mutate: (e: any) => void, file = 'data/grammatika/tais-ja-osasihitis.json') => {
    const copy = structuredClone(good);
    mutate(copy);
    return validateContent({ [file]: copy }, topics, grammar).issues.map((i) => i.message).join('\n');
  };

  it('accepts the unmodified file', () => expect(check(() => {})).toBe(''));
  it('missing correct answer among dropdown options', () =>
    expect(check((e) => (e.items[0].gaps[0].options = ['a', 'b']))).toMatch(/no option is a correct answer/));
  it('duplicate options', () => expect(check((e) => (e.items[0].gaps[0].options = ['raamatu', 'raamatu']))).toMatch(/duplicate option/));
  it('gap count mismatch', () => expect(check((e) => (e.items[0].text = 'Ilma lüngata.'))).toMatch(/do not match/));
  it('missing explanation', () => expect(check((e) => delete e.items[0].gaps[0].explanation)).toMatch(/explanation/));
  it('missing required field', () => expect(check((e) => delete e.level)).toMatch(/level/));
  it('empty answers', () => expect(check((e) => (e.items[0].gaps[0].answers = []))).toMatch(/answers/));
  it('duplicate item ids', () => expect(check((e) => (e.items[1].id = e.items[0].id))).toMatch(/duplicate item id/));
  it('fake linguistic review', () =>
    expect(check((e) => (e.review = { status: 'approved' }))).toMatch(/requires review.reviewedBy/));
  it('unknown taxonomy', () => expect(check((e) => (e.topic = 'xyz'))).toMatch(/unknown topic/));
  it('untrusted link host', () =>
    expect(check((e) => (e.items[0].gaps[0].references = [{ label: 'x', url: 'https://evil.example/x' }]))).toMatch(/allowed host/));
  it('file name and folder must match id and skill', () =>
    expect(check(() => {}, 'data/sonavara/other.json')).toMatch(/file name must equal id[\s\S]*folder/));
  it('duplicate exercise ids across files', () => {
    const issues = validateContent(
      { 'data/grammatika/tais-ja-osasihitis.json': good, 'data/grammatika/copy.json': good },
      topics,
      grammar,
    ).issues;
    expect(issues.some((i) => /duplicate exercise id/.test(i.message))).toBe(true);
  });

  it('drag-drop: distractor equal to an answer', () => {
    const dd = read('data/grammatika/osastav-arvsona-jarel.json');
    dd.distractors.push('venda');
    const msg = validateContent({ 'data/grammatika/osastav-arvsona-jarel.json': dd }, topics, grammar).issues.map((i) => i.message).join('\n');
    expect(msg).toMatch(/more than once|is an accepted answer/);
  });

  it('sentence-builder: accepted order must use exactly the tokens', () => {
    const sb = read('data/kirjutamine/sonajarg-v2.json');
    sb.items[0].accepted.push('eile käisin poes');
    const msg = validateContent({ 'data/kirjutamine/sonajarg-v2.json': sb }, topics, grammar).issues.map((i) => i.message).join('\n');
    expect(msg).toMatch(/does not use exactly the given tokens/);
  });

  it('multiple-choice: correct id must exist', () => {
    const m = read('data/lugemine/kaugtoo-plussid-ja-miinused.json');
    m.items[0].correct = 'z';
    const msg = validateContent({ 'data/lugemine/kaugtoo-plussid-ja-miinused.json': m }, topics, grammar).issues.map((i) => i.message).join('\n');
    expect(msg).toMatch(/not among options/);
  });
});
