import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { bundleTestScript } from '../../lib/browser-test-support.ts';

const FILM = {
  selector: '.hero-media video',
  poster: 'poster.webp',
  editions: {
    en: { video: 'film-en.mp4', captions: { en: 'en.vtt', ru: 'ru.vtt', he: 'he.vtt' } },
    ru: { video: 'film-ru.mp4', captions: { en: 'en.vtt', ru: 'ru.vtt', he: 'he.vtt' } },
  },
};

const replaceIn = async (page: string, pattern: RegExp, next: string): Promise<void> => {
  const html = await readFile(page, 'utf8');
  assert.match(html, pattern, `No place for a film on ${page}`);
  await writeFile(
    page,
    html.replace(pattern, () => next),
  );
};

/** A test build has no films. This gives it the controls they bring: the length on every card of the map and the audio list of the home page. */
export const addFilmControls = async (
  output: string,
  locales: readonly string[],
): Promise<void> => {
  const audioList = await bundleTestScript('scripts/video/pilot/pilot-video-client.ts');
  for (const locale of locales) {
    await replaceIn(
      resolve(output, locale, 'index.html'),
      /<!-- landing-film:[\s\S]*?-->/u,
      `<figure class="hero-media"><video controls width="640" height="360"></video><figcaption>1:10</figcaption></figure>
<script type="application/json" id="course-film-editions">${JSON.stringify([FILM])}</script><script type="module">${audioList}</script>`,
    );
    await replaceIn(
      resolve(output, locale, 'guides/index.html'),
      /(?<=<li data-film="[^"]+") hidden(?=>)/gu,
      ' data-src="film.mp4"',
    );
  }
};
