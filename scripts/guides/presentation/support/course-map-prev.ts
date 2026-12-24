import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';

import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import { routeState } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  renderStrip,
  STEPS,
  STEPS_INTENT,
} from '../../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { readPageSource } from '../../../site/build/pages/page-parts.ts';

/** The lessons of a page in page order. */
const mapRows = (page: string): { id: string; href: string }[] =>
  [...page.matchAll(/data-route-id="([^"]+)">[^]*?<h3><a href="([^"#]+)"/gu)].map(
    ([, id = '', href = '']) => ({ id, href }),
  );

const previousHref = (id: string, steps: typeof STEPS): string | undefined =>
  /course-route__edge--prev" href="([^"]+)"/u.exec(
    renderStrip(steps, routeState(steps, id, new Set()), id),
  )?.[1];

const readGuidePage = (name: string): Promise<string> =>
  readPageSource(
    resolve(import.meta.dirname, `../../../../docs/pages/sdlc-development/guides/${name}.html`),
  );

await test('the back arrow of a lesson opens the row that stands before it, intent starts after the preparation and analysis after intent', async () => {
  const branches = new Map(courseNames.branches.map(({ id, of }) => [id, of]));
  const preparation = mapRows(await readGuidePage('preparation'));
  assert.deepEqual(
    preparation.map(({ id }) => id),
    ['0', '0a', 'sdd', 'metarepo'],
  );
  const intent = mapRows(await readGuidePage('intent'));
  const pages = [
    { steps: STEPS, rows: preparation, before: undefined },
    { steps: STEPS, rows: mapRows(await readGuidePage('index')), before: intent.at(-1) },
    { steps: STEPS_INTENT, rows: intent, before: preparation.at(-1) },
  ];
  for (const { steps, rows, before: entry } of pages) {
    assert.ok(rows.length >= preparation.length, 'the page lists its lessons');
    const line = rows.filter(({ id }) => !branches.has(id));
    for (const { id } of rows) {
      const before = branches.has(id)
        ? rows.find((row) => row.id === branches.get(id))
        : (line[line.findIndex((row) => row.id === id) - 1] ?? entry);
      assert.equal(previousHref(id, steps), before?.href, `${id}: the back arrow`);
    }
  }
});
