/** Read-only inventory of validated repository content, including drafts.
 * Run npm run validate:data separately to check actual audio files and hashes. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateContent } from '../src/services/content/validate';
import { validateWritingTasks, writingTasks } from '../src/services/content/writingTasks';
import { examReadiness } from '../src/services/exam/readiness';

const data = join(import.meta.dirname, '..', 'data');
const read = (file: string): unknown => JSON.parse(readFileSync(join(data, file), 'utf8'));
const files: Record<string, unknown> = {};
for (const dir of ['lugemine', 'kuulamine', 'kirjutamine', 'grammatika', 'sonavara']) {
  for (const name of readdirSync(join(data, dir)).filter(n => n.endsWith('.json'))) {
    files['data/' + dir + '/' + name] = read(dir + '/' + name);
  }
}
const result = validateContent(files, read('taxonomy/topics.json'), read('taxonomy/grammar.json'));
const writingErrors = validateWritingTasks(read('writing/tasks.json'), result.topics.map(t => t.id));
if (result.issues.length || writingErrors.length) {
  console.error('Content validation failed; inventory withheld.', result.issues, writingErrors);
  process.exitCode = 1;
} else {
  const report = examReadiness(result.exercises, writingTasks);
  console.log(JSON.stringify({
    scope: 'Repository metadata only: not official exam readiness, not human linguistic review or audio playback verification.',
    warningCount: result.warnings.length,
    ...report,
  }, null, 2));
}
