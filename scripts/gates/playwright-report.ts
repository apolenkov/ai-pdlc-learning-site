// Playwright can finish successfully even when tests were skipped. Check its JSON summary too.
import { readFileSync } from 'node:fs';

const nonnegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

interface Counts {
  expected: number;
  unexpected: number;
  flaky: number;
  skipped: number;
}

const counts = (stats: unknown): stats is Counts =>
  typeof stats === 'object' &&
  stats !== null &&
  'expected' in stats &&
  'unexpected' in stats &&
  'flaky' in stats &&
  'skipped' in stats &&
  [stats.expected, stats.unexpected, stats.flaky, stats.skipped].every(nonnegativeInteger);

function checkBrowserReport(report: unknown, minimum: number): void {
  if (!nonnegativeInteger(minimum) || minimum === 0)
    throw new Error('A positive browser test minimum is required');
  if (
    typeof report !== 'object' ||
    report === null ||
    !('stats' in report) ||
    !counts(report.stats)
  )
    throw new Error('Missing or invalid browser result counts');
  const { expected, unexpected, flaky, skipped } = report.stats;
  if (expected < minimum || unexpected !== 0 || flaky !== 0 || skipped !== 0)
    throw new Error(
      `Browser test run rejected: expected=${String(expected)}, minimum=${String(minimum)}, unexpected=${String(unexpected)}, flaky=${String(flaky)}, skipped=${String(skipped)}`,
    );
}

if (import.meta.main) {
  const [path, minimum] = process.argv.slice(2);
  if (!path || !minimum) throw new Error('Usage: playwright-report.ts <report.json> <minimum>');
  const report: unknown = JSON.parse(readFileSync(path, 'utf8'));
  checkBrowserReport(report, Number(minimum));
}
