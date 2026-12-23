import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildLearningSite } from './build-learning-pages.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

await test('build refuses a symlinked output parent before deleting external files', async (t) => {
  const cache = join(ROOT, '.cache');
  await mkdir(cache, { recursive: true });
  const sandbox = await mkdtemp(join(cache, 'output-safety-'));
  t.after(() => rm(sandbox, { recursive: true, force: true }));

  const external = join(sandbox, 'external');
  const marker = join(external, 'site', 'marker.txt');
  await mkdir(dirname(marker), { recursive: true });
  await writeFile(marker, 'synthetic external content');
  const outputParent = join(sandbox, 'output');
  await mkdir(outputParent);
  await symlink(external, join(outputParent, 'escape'));

  await assert.rejects(
    () => buildLearningSite(join(outputParent, 'escape', 'site')),
    /Refusing output/u,
  );
  assert.equal(await readFile(marker, 'utf8'), 'synthetic external content');
});

await test('the alternate navigation build replaces stale files and emits a local redirect', async (t) => {
  const cache = join(ROOT, '.cache');
  await mkdir(cache, { recursive: true });
  const sandbox = await mkdtemp(join(cache, 'output-build-'));
  const previous = process.env.COURSE_NAV;
  t.after(async () => {
    if (previous === undefined) delete process.env.COURSE_NAV;
    else process.env.COURSE_NAV = previous;
    await rm(sandbox, { recursive: true, force: true });
  });
  process.env.COURSE_NAV = 'nested';
  const output = join(sandbox, 'nested', 'site');
  await buildLearningSite(output);
  const home = await readFile(join(output, 'index.html'), 'utf8');
  assert.ok(home.includes('location.replace("guides/index.html" + location.hash)'));
  const menu = await readFile(join(output, 'guides/index.html'), 'utf8');
  assert.match(menu, /data-nav-item="map"[^>]*href="\.\.\/\.\.\/#sdlc"/u);
  assert.ok(menu.includes('id="menu-stage-1-learning" href="../guides/intent.html"'));
  assert.ok(menu.includes('id="menu-stage-2-learning" href="../guides/index.html"'));
  assert.ok(menu.includes('id="menu-stage-2-levels" href="../analysis-maturity-map.html"'));
  assert.ok(menu.includes('data-nav-item="reference" href="../../#help"'));
  assert.doesNotMatch(menu, /class="language-switch"/u);
  const stale = join(output, 'stale');
  await writeFile(stale, 'stale');
  await buildLearningSite(output);
  await assert.rejects(readFile(stale), { code: 'ENOENT' });
  assert.deepEqual(
    await readFile(join(output, 'site-nav.css')),
    await readFile(join(ROOT, 'docs/pages/sdlc-development/site-nav.css')),
  );
});
