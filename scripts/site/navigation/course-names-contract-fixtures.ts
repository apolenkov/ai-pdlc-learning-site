import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

import { codeOf, pageOf, type CourseNames } from './course-map.ts';

/** Shared setup of the course-names contract tests, split across files to stay under the size limit. */
export const root = resolve(import.meta.dirname, '../../..');
export const execFileAsync = promisify(execFile);
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Rows of the rendered course map: code, page link and title without word-break tags. */
const mapSteps = (html: string): [string, string, string][] =>
  [...html.matchAll(/id="map-([^"]+)"[^]*?<a href="([^"]+)">([\s\S]*?)<\/a>/gu)].map(
    ([, code = '', href = '', title = '']) => [code, href, title.replaceAll('<wbr>', '')],
  );

/** Assert that rendered map rows cover the expected steps with their codes, pages and titles. */
export const assertMapSteps = (html: string, names: CourseNames, expected: readonly string[]) => {
  const steps = mapSteps(html);
  assert.deepEqual(
    steps.map(([code]) => code).sort(),
    [...expected.map((id) => codeOf(names, id)), ...names.extras.map((extra) => extra.code)].sort(),
  );
  for (const id of expected) {
    assert.deepEqual(
      steps.find(([code]) => code === codeOf(names, id)),
      [codeOf(names, id), pageOf(names, id), names.guides[id]!.title.replaceAll('<wbr>', '')],
    );
  }
};
