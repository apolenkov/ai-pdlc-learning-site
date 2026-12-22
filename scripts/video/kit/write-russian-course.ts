#!/usr/bin/env node
// The course names in Russian for the film tools: films are recorded in Russian, page sources are English.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { localizedSource } from '../../i18n/edition/source.ts';

const SITE = resolve(import.meta.dirname, '../../../docs/pages/sdlc-development');
const FILES = ['course-names.json', 'guides/route-steps.json', 'guides/renderer/common.ts'];

/** Write the files that COURSE_NAMES and COURSE_ROUTE of build-map.ts point at. */
export const writeRussianCourse = (output: string): void => {
  for (const file of FILES) {
    const source = resolve(SITE, file);
    const target = resolve(output, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, localizedSource(source, readFileSync(source, 'utf8')));
  }
};

if (import.meta.main) {
  const output = resolve('.cache/course-ru');
  writeRussianCourse(output);
  console.log(
    `COURSE_NAMES=${output}/course-names.json COURSE_ROUTE=${output}/guides/route-steps.json`,
  );
}
