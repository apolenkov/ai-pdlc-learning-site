import {
  renderStrip,
  STEPS,
  STEPS_INTENT,
} from '../../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { routeState } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { readIntentPageSource } from '../../../site/navigation/course-map.ts';
import { readPageSource } from '../../../site/build/page-parts.ts';

/** The guides of a map in page order; a branch row stands after the step it belongs to. */
const mapRows = (page: string): { id: string; href: string }[] =>
  [...page.matchAll(/data-route-id="([^"]+)">[^]*?<h4><a href="([^"#]+)(#[^"]*)?"/gu)].flatMap(
    ([, id = '', href = '', hash]) => (hash ? [] : [{ id, href }]),
  );

const previousHref = (id: string, steps: typeof STEPS): string | undefined =>
  /course-route__edge--prev" href="([^"]+)"/u.exec(
    renderStrip(steps, routeState(steps, id, new Set()), id),
  )?.[1];

await test('the back arrow of a lesson opens the row that stands before it on the course map', async () => {
  const branches = new Map(courseNames.branches.map(({ id, of }) => [id, of]));
  const pages = [
    {
      steps: STEPS,
      page: await readPageSource(
        resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development/guides/index.html'),
      ),
    },
    { steps: STEPS_INTENT, page: await readIntentPageSource() },
  ];
  for (const { steps, page } of pages) {
    const rows = mapRows(page);
    assert.equal(rows.length, steps.length, 'every step of the strip has its row');
    const line = rows.filter(({ id }) => !branches.has(id));
    for (const { id } of rows) {
      const before = branches.has(id)
        ? rows.find((row) => row.id === branches.get(id))
        : line[line.findIndex((row) => row.id === id) - 1];
      assert.equal(previousHref(id, steps), before?.href, `${id}: the back arrow`);
    }
  }
});
