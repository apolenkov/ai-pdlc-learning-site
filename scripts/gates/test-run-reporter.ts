// Checks the result of a node:test run, so a green run means the tests really ran: nothing is
// skipped or todo unless the named list allows it, and at least TEST_MIN_EXECUTED tests ran.
// Loaded through --test-reporter next to a reporter that prints the run.
import { relative, resolve } from 'node:path';
import type { TestEvent } from 'node:test/reporters';

const ROOT = resolve(import.meta.dirname, '../..');

export interface NotRun {
  file: string;
  name: string;
  reason: string;
}

// A lawful skip is listed here by file, test name and the exact skip reason. Todo is never allowed.
export const ALLOWED_SKIPS: readonly NotRun[] = [
  // The stage kit is a template: it has no personal planning import until a learner adds one.
  {
    file: 'stages/stage-4-requirements/tests/repository/meta.test.ts',
    name: 'prepared personal context separates planning provenance from the service pin',
    reason: 'the pristine template has no personal planning import',
  },
];

export const judgeRun = (
  executed: number,
  notRun: readonly NotRun[],
  minimum: number,
  allowed: readonly NotRun[] = ALLOWED_SKIPS,
): string[] => {
  const problems = notRun
    .filter(
      (test) =>
        !allowed.some(
          (skip) =>
            resolve(ROOT, skip.file) === test.file &&
            skip.name === test.name &&
            skip.reason === test.reason,
        ),
    )
    .map(({ file, name }) => `skipped or todo: ${relative(ROOT, file)} > ${name}`);
  // A floor that is not a number must fail the run rather than pass silently.
  if (Number.isNaN(minimum) || executed < minimum) {
    problems.push(`executed ${String(executed)} tests, expected at least ${String(minimum)}`);
  }
  return problems;
};

export default async function* runReporter(
  source: AsyncIterable<TestEvent>,
): AsyncGenerator<string> {
  const minimum = Number(process.env['TEST_MIN_EXECUTED'] ?? 0);
  // A test run started by a test must not inherit the floor.
  delete process.env['TEST_MIN_EXECUTED'];
  const notRun: NotRun[] = [];
  let executed = 0;
  for await (const event of source) {
    if (event.type !== 'test:pass' && event.type !== 'test:fail') continue;
    const { data } = event;
    if (data.todo !== undefined) {
      // No listed reason matches an empty one, so a todo never passes.
      notRun.push({ file: data.file ?? '', name: data.name, reason: '' });
    } else if (data.skip !== undefined) {
      notRun.push({ file: data.file ?? '', name: data.name, reason: String(data.skip) });
    } else if (data.details.type !== 'suite') {
      executed += 1;
    }
  }
  const problems = judgeRun(executed, notRun, minimum);
  if (problems.length === 0) return;
  process.exitCode = 1;
  yield `\nTest run rejected:\n${problems.map((problem) => `  ${problem}\n`).join('')}`;
}
