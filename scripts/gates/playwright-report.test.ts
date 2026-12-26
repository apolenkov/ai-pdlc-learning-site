import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./playwright-report.ts', import.meta.url));
const passing = { expected: 1, unexpected: 0, flaky: 0, skipped: 0 };

const cases = [
  { name: 'all tests executed', stats: passing, minimum: '1', status: 0 },
  { name: 'one test skipped', stats: { ...passing, skipped: 1 }, minimum: '1', status: 1 },
  { name: 'no test executed', stats: { ...passing, expected: 0 }, minimum: '1', status: 1 },
  { name: 'below minimum', stats: passing, minimum: '2', status: 1 },
  { name: 'unexpected failure', stats: { ...passing, unexpected: 1 }, minimum: '1', status: 1 },
  { name: 'flaky test', stats: { ...passing, flaky: 1 }, minimum: '1', status: 1 },
  { name: 'invalid counts', stats: {}, minimum: '1', status: 1 },
  { name: 'invalid minimum', stats: passing, minimum: '0', status: 1 },
] as const;

for (const { name, stats, minimum, status } of cases) {
  await test(`browser result gate: ${name}`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'browser-report-'));
    try {
      const file = join(dir, 'report.json');
      writeFileSync(file, JSON.stringify({ stats }));
      const result = spawnSync(process.execPath, [checker, file, minimum], { encoding: 'utf8' });
      assert.equal(result.status, status, result.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
