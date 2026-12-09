import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('exam readiness command', () => {
  it('runs the actual repository inventory and emits valid nonempty JSON', () => {
    // Use the locked vite-node bin directly rather than shell-specific npm wrappers.
    const stdout = execFileSync(process.execPath, [
      join(process.cwd(), 'node_modules', 'vite-node', 'dist', 'cli.mjs'),
      join(process.cwd(), 'scripts', 'exam-readiness.ts'),
    ], { cwd: process.cwd(), encoding: 'utf8', timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
    const report = JSON.parse(stdout);
    expect(report.scope).toContain('Repository metadata only');
    expect(report.warningCount).toBeGreaterThanOrEqual(0);
    expect(report.objective).toHaveLength(8);
    expect(report.writing).toHaveLength(2);
    for (const slot of report.objective) {
      expect(slot.published).toBeGreaterThan(0);
      expect(slot.tasks.length).toBe(slot.published + slot.drafts + slot.rejected);
    }
    for (const slot of report.writing) expect(slot.prototypes.length).toBeGreaterThan(0);
  }, 35_000);
});
