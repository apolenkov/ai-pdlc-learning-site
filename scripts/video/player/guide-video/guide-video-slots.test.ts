import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { readChapters } from '../../../../docs/pages/sdlc-development/guides/assets/video/chapters.ts';
import { readLearningEnhancementsCss } from '../../../site/build/learning-enhancements-css.ts';
import { readPageSource } from '../../../site/build/pages/page-parts.ts';
import { FILMS_OFF_PAGES } from '../pages/films-off-pages.ts';
import { addGuideVideo, BLOCK_MAP, INTENT_OVERVIEW } from './guide-video.ts';
import { placeFilm } from './guide-video-test-support.ts';

await test('video chapter parsing rejects malformed, invalid and empty usable data before mounting a player', () => {
  const chapter = { n: 1, title: 'Шаг', step: 1, start: 0, speechStart: 0, end: 5 };
  const valid = JSON.stringify([chapter]);
  assert.deepEqual(readChapters(valid), [chapter], 'valid chapters preserve order and values');
  for (const source of [
    '{',
    '{}',
    '[]',
    JSON.stringify([{ ...chapter, end: 'invalid' }]),
    valid.replace('"end":5', '"end":1e999'),
    JSON.stringify([{ ...chapter, title: 'Конечная заставка' }]),
  ]) {
    assert.equal(
      readChapters(source),
      null,
      `${source}: malformed or unusable data must fail closed`,
    );
  }
});

await test('the map film plays in its #howto-film slot, without a manifest the page stays as it was', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'guide-video-map-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const out = join(root, 'out');
  await mkdir(join(out, 'guides'), { recursive: true });
  const map =
    '<html><head></head><body><div class="map-howto__film" id="howto-film"></div></body></html>';
  await writeFile(join(out, 'guides/index.html'), map);
  assert.equal(await addGuideVideo(out, root, BLOCK_MAP), false);
  assert.equal(await readFile(join(out, 'guides/index.html'), 'utf8'), map);
  await placeFilm(root, BLOCK_MAP, { file: 'block-map-720p.mp4', bytes: Buffer.from('map film') });
  assert.equal(await addGuideVideo(out, root, BLOCK_MAP), true);
  const html = await readFile(join(out, 'guides/index.html'), 'utf8');
  assert.match(html, /id="guide-video-chapters-map"[^>]*data-slot="howto-film"/u);
  assert.match(html, /<script src="assets\/video\/guide-video\.js"><\/script><\/body>/u);
});

await test('the films about the pages of the stages have no place on these pages', async () => {
  for (const name of ['index', 'intent']) {
    const page = await readPageSource(`docs/pages/sdlc-development/guides/${name}.html`);
    assert.doesNotMatch(page, /howto-film|intent-overview-film|map-howto|lesson-video/u, name);
  }
  assert.doesNotMatch(await readLearningEnhancementsCss(), /map-howto|film-gated/u);
  for (const film of [BLOCK_MAP, INTENT_OVERVIEW])
    assert.ok(FILMS_OFF_PAGES.includes(film.manifest), film.manifest);
});

await test('the intent overview film plays in its slot when a page gives it one', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'guide-video-intent-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const out = join(root, 'out');
  await mkdir(join(out, 'guides'), { recursive: true });
  const page = '<html><head></head><body><div id="intent-overview-film"></div></body></html>';
  await writeFile(join(out, 'guides/intent.html'), page);
  assert.equal(await addGuideVideo(out, root, INTENT_OVERVIEW), false, 'no mp4, no player');
  await placeFilm(root, INTENT_OVERVIEW, {
    file: 'intent-overview-720p.mp4',
    bytes: Buffer.from('intent film'),
  });
  assert.equal(await addGuideVideo(out, root, INTENT_OVERVIEW), true);
  const html = await readFile(join(out, 'guides/intent.html'), 'utf8');
  assert.match(html, /id="guide-video-chapters-overview"[^>]*data-slot="intent-overview-film"/u);
});
