import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { readPageSource } from '../build/page-parts.ts';

const site = (path: string) =>
  path.endsWith('.html')
    ? readPageSource(`docs/pages/sdlc-development/${path}`)
    : readFile(new URL(`../../../docs/pages/sdlc-development/${path}`, import.meta.url), 'utf8');
const enhancements = (file: string) => site(`guides/learning-enhancements/${file}`);

/** Declarations of the rule whose selector list is exactly `selector`. */
const rule = (css: string, selector: string): string => {
  const found = [...css.replace(/\/\*[\s\S]*?\*\//gu, '').matchAll(/([^{}]+)\{([^{}]*)\}/gu)].find(
    ([, selectors]) => selectors!.trim() === selector,
  );
  assert.ok(found, `no rule ${selector}`);
  return found[2]!;
};

await test('both course maps explain the check mark beside a number with the strip’s own sign', async () => {
  const strip = await site('route-strip.css');
  const sign = /content:\s*"([^"]+)"/u.exec(
    rule(strip, '.course-route [data-selfchecked]::after'),
  )?.[1];
  assert.equal(sign, '✓');
  const css = await enhancements('08-course-map-and-rhythm.css');
  assert.match(
    rule(css, '.map-howto__key.is-selfchecked i::before'),
    new RegExp(`content:\\s*["']${sign}["']`, 'u'),
  );
  for (const page of ['guides/index.html', 'guides/intent.html']) {
    const legend = (await site(page)).match(/<p class="map-howto__legend">([\s\S]*?)<\/p>/u)?.[1];
    assert.ok(legend, page);
    assert.match(
      legend,
      /<span class="map-howto__key is-selfchecked"><i aria-hidden="true"><\/i>пройден: отмечены все пункты самопроверки<\/span>/u,
      page,
    );
    assert.doesNotMatch(legend, /is-passed|заливка|галочка/u, page);
  }
  assert.doesNotMatch(css, /\.map-howto__key\.is-passed/u);
});

await test('the intent page pins its introduction heading for the deferred map strip', async () => {
  assert.match(
    await site('guides/intent.html'),
    /<section class="course-surface" aria-labelledby="course-introduction-title">\s*<h2 id="course-introduction-title">Подготовка<\/h2>/u,
  );
});

await test('the extra card on the course map is visibly secondary to the preparation guides', async () => {
  const css = await enhancements('08-course-map-and-rhythm.css');
  const extra = rule(css, '.course-map__step--extra .course-map__mark');
  assert.match(extra, /border-style:\s*dashed/u);
  assert.match(rule(css, '.course-map__step--extra'), /background:\s*transparent/u);
  assert.match(rule(css, '.course-map__kind'), /color:\s*var\(--course-ink-muted\)/u);
});

await test('the lesson stack starts with its learning goals and keeps the contents beside the reading column', async () => {
  const css = await enhancements('09-step-layout.css');
  assert.match(
    css,
    /body:not\([^)]*\) \.lesson-goal \{[^}]*min-width: 0/u,
    'the learning goal section is a plain block',
  );
  assert.match(
    css,
    /body:not\([^)]*\) #guide-content \{[\s\S]*?grid-template-columns: 232px minmax\(0, 1fr\)/u,
    'the contents stand in the margin column',
  );
});
