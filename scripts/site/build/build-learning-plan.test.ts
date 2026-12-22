import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import test from 'node:test';

import { SITE_FILE_LIST } from './site-file-list.ts';
import { retiredPageRedirects } from './pages-route-manifest.ts';
import { planLearningSite } from './build-learning-pages.ts';
import { readEnglishSource } from '../../i18n/edition/english.ts';

const plan = await planLearningSite();

await test('the site plan lists each output path once and needs no output directory', () => {
  const paths = plan.map((entry) => entry.path);
  assert.deepEqual(
    paths.sort(),
    [...SITE_FILE_LIST, ...retiredPageRedirects.map((entry) => entry.outputPath)].sort(),
  );
  assert.equal(new Set(paths).size, paths.length);
  for (const required of [
    'index.html',
    'course-motion.js',
    'favicon.svg',
    'guides/metarepository.html',
  ])
    assert.ok(paths.includes(required), required);
});

await test('every copied entry points at an existing source and every written entry has content', async () => {
  for (const entry of plan) {
    if ('from' in entry) await access(entry.from);
    else assert.ok(entry.content.length > 0, entry.path);
  }
});

await test('planned pages carry the site chrome placed by the shared page transform', () => {
  const index = plan.find((entry) => entry.path === 'index.html');
  assert.ok(index && 'content' in index);
  assert.match(index.content, /<html[\s>]/u);
});

await test('preparation guide four ships from Markdown with adjacent steps and the old URL', () => {
  const page = (path: string): string => {
    const entry = plan.find((item) => item.path === path);
    assert.ok(entry && 'content' in entry, `published page: ${path}`);
    return entry.content;
  };
  const guide = page('ru/guides/p4-metarepository.html');
  assert.match(guide, /<body data-stage="metarepo">/u);
  const hero = guide.match(/<header class="hero">([^]*?)<\/header>/u)![1]!;
  const start = hero.match(
    /<a class="btn btn--primary hero-start" href="#([^"]+)">Начать ↓<\/a>/u,
  )?.[1];
  assert.ok(start, 'the hero start link is present');
  assert.equal(start, 'find-product');
  assert.ok(guide.includes(`<h2 id="${start}">`));
  assert.match(hero, /class="proof"><span>Наблюдаемый результат<\/span><strong>[^<]+<\/strong>/u);
  assert.doesNotMatch(hero, /meta-tools| download|window\.print/u);
  assert.match(
    guide,
    /class="terminal-copy">[^]*?class="btn btn--link btn--s copy-example">Скопировать<\/button>[^]*?<pre tabindex="0"><code/u,
  );
  for (const [locale, note, description] of [
    ['ru', 'Поправка к ролику.', 'Кадр настройки навыков снят на прежней версии OpenSpec.'],
    [
      'en',
      'Video correction.',
      'The skill setup scene was recorded with an earlier version of OpenSpec.',
    ],
    ['he', 'תיקון לסרטון.', 'הקטע על הגדרת מיומנויות צולם בגרסה קודמת של OpenSpec.'],
  ] as const) {
    const localized = page(`${locale}/guides/p4-metarepository.html`);
    const correction =
      /<section class="lesson-goal"[^>]*><\/section>\s*<p><strong>([^<]+)<\/strong>([^<]+)<\/p>\s*<div class="terminal-copy">([^]*?)<\/pre>/u.exec(
        localized,
      );
    assert.equal(correction?.[1], note);
    assert.ok(correction?.[2]?.trim().startsWith(description), locale);
    assert.match(
      correction?.[3] ?? '',
      /class="btn btn--link btn--s copy-example"[^]*?<code[^>]*>openspec init --tools claude,codex --scope project\n/u,
    );
  }
  assert.match(guide, /rel="prev" href="p3-sdd.html"/u);
  assert.match(guide, /rel="next" href="s1-git.html"/u);
  assert.match(guide, /href="metarepository.md" download/u);
  assert.match(
    guide,
    /<section id="lesson-check"[^]*?<ul class="check">[^]*?<\/ul>[^]*?<\/section>/u,
  );
  // p1 and p2 lost their extra link past the next preparation; the course map and p3's footer lead here.
  for (const name of ['index', 'p3-sdd'])
    assert.match(page(`ru/guides/${name}.html`), /href="p4-metarepository.html"/u);
  for (const name of ['p1-zachem', 'p2-git', 'p3-sdd'])
    assert.doesNotMatch(
      page(`ru/guides/${name}.html`),
      /meta-preparation/u,
      `${name}: transitions live only in the footer, no separate preparation link above it`,
    );
  const legacyAlias = page('guides/metarepository.html');
  const legacyTarget = /http-equiv="refresh" content="0;url=([^"]+)"/u.exec(legacyAlias)?.[1];
  assert.ok(legacyTarget, 'the legacy root address redirects');
  assert.equal(
    new URL(
      legacyTarget,
      'https://apolenkov.github.io/ai-pdlc-learning-site/guides/metarepository.html',
    ).pathname,
    '/ai-pdlc-learning-site/ru/guides/p4-metarepository.html',
  );
  const russianAlias = page('ru/guides/metarepository.html');
  const russianTarget = /http-equiv="refresh" content="0;url=([^"]+)"/u.exec(russianAlias)?.[1];
  assert.ok(russianTarget, 'the old Russian alias still redirects');
  assert.equal(
    new URL(
      russianTarget,
      'https://apolenkov.github.io/ai-pdlc-learning-site/ru/guides/metarepository.html',
    ).pathname,
    '/ai-pdlc-learning-site/ru/guides/p4-metarepository.html',
  );
});

await test('redirects preserve fragments unless the destination selects one', async () => {
  const { redirectStub, retiredPages } = await import('./course-pages.ts');
  const moved = redirectStub('../guide.html');
  assert.ok(moved.includes('content="0;url=../guide.html"'));
  assert.ok(moved.includes('location.replace("../guide.html" + location.hash)'));
  assert.ok(moved.includes('Страница переехала: <a href="../guide.html">открыть новый адрес</a>.'));
  assert.ok(moved.includes('<title>Страница переехала · AI PDLC Learning</title>'));
  const retired = redirectStub('./#start', 'Home');
  assert.ok(retired.includes('location.replace("./#start")'));
  assert.ok(retired.includes('Этого раздела больше нет: <a href="./#start">Home</a>.'));
  assert.ok(retired.includes('<title>Раздел убран · AI PDLC Learning</title>'));
  for (const [, html] of retiredPages('public')) assert.ok(html.includes('Раздел убран'));
});

const contentOf = (path: string): string => {
  const entry = plan.find((item) => item.path === path);
  assert.ok(entry && 'content' in entry, path);
  return entry.content;
};

await test('published examples keep their own language and relative asset depth', () => {
  for (const locale of ['ru', 'en']) {
    const page = contentOf(`${locale}/guides/examples/intent-plan/strong-intent.html`);
    assert.ok(page.includes('href="../../metarepository.css"'));
    assert.ok(page.includes('href="../../../favicon.svg"'));
    assert.ok(
      page.includes(locale === 'en' ? '<h1>Strong Intent:' : '<h1>Сильная запись намерения:'),
    );
  }
});

await test('the English download contains the complete ordered Markdown source', async () => {
  const { readdir } = await import('node:fs/promises');
  const guides = new URL('../../../docs/pages/sdlc-development/guides/', import.meta.url);
  const parts = new URL('metarepository/', guides);
  let expected = readEnglishSource(new URL('metarepository.md', guides));
  for (const file of (await readdir(parts)).sort())
    if (/^[^.]+\.md$/u.test(file)) expected += readEnglishSource(new URL(file, parts));
  assert.equal(contentOf('en/guides/metarepository.md'), expected);
});

await test('styles, previews and comparison markup reach their intended pages', async () => {
  const { LEARNING_ENHANCEMENT_PARTS } = await import('./learning-enhancements-css.ts');
  assert.deepEqual(
    contentOf('guides/learning-enhancements.css').split('\n'),
    LEARNING_ENHANCEMENT_PARTS.map((part) => `@import url("./learning-enhancements/${part}");`),
  );
  assert.ok(
    contentOf('ru/analytics-process-sdd.html').includes(
      '<link rel="stylesheet" href="analytics-process-sdd.css">\n',
    ),
  );
  assert.ok(!contentOf('ru/roles.html').includes('analytics-process-sdd.css'));
  assert.ok(
    contentOf('ru/guides/index.html').includes('<table aria-labelledby="comparison-title">'),
  );
  assert.ok(contentOf('ru/guides/index.html').includes('href="../favicon.svg"'));
  assert.ok(contentOf('ru/guides/p4-metarepository.html').includes('href="../favicon.svg"'));
  assert.ok(contentOf('ru/testing-maturity-map.html').includes('href="./favicon.svg"'));
  const { readFile } = await import('node:fs/promises');
  assert.equal(
    contentOf('landing.js'),
    await readFile(
      new URL('../../../docs/pages/sdlc-development/landing.js', import.meta.url),
      'utf8',
    ),
  );
  for (const path of ['og-cover.png', 'og-cover-en.png']) {
    const entry = plan.find((item) => item.path === path);
    assert.ok(entry && 'from' in entry && entry.from.endsWith('/' + path), path);
  }
});
