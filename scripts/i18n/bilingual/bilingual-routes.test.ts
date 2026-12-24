import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { buildLearningSite } from '../../site/build/build-learning-pages.ts';
import { languageSwitchScript } from './bilingual-language-switch.ts';
import {
  addBilingualRoutes,
  bilingualStaticFiles,
  type SiteEntry,
  SUPPORTED_LOCALES,
} from './bilingual-routes.ts';

const root = process.cwd();

const entry = (path: string, content: string): SiteEntry => ({ path, content });
/** The same pages in the source language and in the Russian edition. */
const siteOf = (pages: readonly (readonly [string, string, string])[]): Promise<SiteEntry[]> =>
  addBilingualRoutes(
    pages.map(([path, english]) => entry(path, english.replace('<html>', '<html lang="en">'))),
    pages.map(([path, , russian]) => entry(path, russian.replace('<html>', '<html lang="ru">'))),
    root,
  );
const pagesOf = (entries: SiteEntry[]): Map<string, string> =>
  new Map(
    entries
      .filter((item): item is Extract<SiteEntry, { content: string }> => 'content' in item)
      .map(({ path, content }) => [path, content]),
  );

await test('supported locale registry exposes native labels and direction', () => {
  assert.ok(
    SUPPORTED_LOCALES.some(
      ({ code, label, nativeLabel }) =>
        code === 'en' && label === 'Language' && nativeLabel === 'English',
    ),
  );
  assert.ok(
    SUPPORTED_LOCALES.some(
      ({ code, label, nativeLabel }) =>
        code === 'ru' && label === 'Язык' && nativeLabel === 'Русский',
    ),
  );
  for (const locale of SUPPORTED_LOCALES) {
    assert.match(locale.code, /^[a-z]{2,3}$/u);
    assert.ok(locale.nativeLabel.length > 0);
    assert.ok(locale.label.length > 0);
    assert.ok(['ltr', 'rtl'].includes(locale.dir));
  }
});

await test('pilot pages have locale routes, accessible switches and matching document direction', async () => {
  const page = (heading: string): string =>
    `<!doctype html><html><head></head><body><header></header><main><h1>${heading}</h1></main></body></html>`;
  const entries = await siteOf([
    ['index.html', page('PDLC Map'), page('Карта PDLC')],
    ['guides/index.html', page('Course catalog'), page('Каталог курса')],
    ['guides/p1-zachem.html', page('Preparation'), page('Подготовка')],
    [
      'guides/examples/intent-plan/strong-intent.html',
      page('Strong example'),
      page('Сильный пример'),
    ],
  ]);
  const pages = pagesOf(entries);

  for (const path of [
    'index.html',
    'guides/index.html',
    'guides/p1-zachem.html',
    'guides/examples/intent-plan/strong-intent.html',
  ]) {
    const english = pages.get(`en/${path}`);
    const russian = pages.get(`ru/${path}`);
    assert.ok(english, `missing English route for ${path}`);
    assert.ok(russian, `missing Russian route for ${path}`);
    assert.match(english, /<html[^>]*lang="en"[^>]*dir="ltr"/u);
    assert.match(russian, /<html[^>]*lang="ru"[^>]*dir="ltr"/u);
    assert.match(english, /<details class="language-switch"><summary>Language<\/summary>/u);
    assert.match(english, /aria-current="page"/u);
    assert.match(english, /rel="alternate" hreflang="en"/u);
    assert.match(english, /rel="alternate" hreflang="ru"/u);
    assert.match(russian, /<details class="language-switch"><summary>Язык<\/summary>/u);
    assert.match(russian, /rel="alternate" hreflang="en"/u);
    assert.match(russian, /rel="alternate" hreflang="ru"/u);
    assert.match(english, /<link rel="stylesheet" href="[^"]*language-switch\.css"/u);
    const pageUrl = (locale: string): URL =>
      new URL(`https://apolenkov.github.io/ai-pdlc-learning-site/${locale}/${path}`);
    const expectedPath = (locale: string): string =>
      `/ai-pdlc-learning-site/${locale}/${path === 'index.html' ? '' : path}`.replace(/\/$/u, '');
    const pagesToCheck: readonly (readonly [string, string])[] = [
      [english, 'en'],
      [russian, 'ru'],
    ];
    for (const locale of ['en', 'ru'] as const) {
      for (const [html, fromLocale] of pagesToCheck) {
        const href = new RegExp(`<a href="([^"]+)" lang="${locale}"`, 'u').exec(html)?.[1];
        if (!href) throw new Error(`Missing ${locale} switch link for ${fromLocale}/${path}`);
        assert.equal(
          new URL(href, pageUrl(fromLocale)).pathname.replace(/\/$/u, ''),
          expectedPath(locale),
        );
      }
    }
  }
});

await test('root route serves English and old pilot paths redirect to Russian with query and hash', async () => {
  const home = (heading: string, own: string, catalog: string): string =>
    `<!doctype html><html><head></head><body><header></header><main><h1>${heading}</h1><a href="./">${own}</a><a href="guides/index.html#catalog">${catalog}</a><img src="./hero.png" data-src="../lazy.png" data-href="./opaque"><script>const href = "./script-target";</script></main></body></html>`;
  const catalog = (heading: string): string =>
    `<!doctype html><html><head></head><body><main><h1>${heading}</h1></main></body></html>`;
  const entries = await siteOf([
    ['index.html', home('PDLC Map', 'Home', 'Catalog'), home('Карта PDLC', 'Домой', 'Каталог')],
    ['guides/index.html', catalog('Course catalog'), catalog('Каталог курса')],
  ]);
  const pages = pagesOf(entries);
  const homepage = pages.get('index.html');
  const oldCatalog = pages.get('guides/index.html');

  assert.ok(homepage);
  assert.match(homepage, /<html[^>]*lang="en"[^>]*dir="ltr"/u);
  assert.match(
    homepage,
    /rel="canonical" href="https:\/\/apolenkov\.github\.io\/ai-pdlc-learning-site\/"/u,
  );
  assert.match(homepage, /hreflang="x-default"/u);
  assert.match(homepage, /<h1>PDLC Map<\/h1>/u);
  assert.match(homepage, /href="\/ai-pdlc-learning-site\/"/u);
  assert.match(homepage, /href="\/ai-pdlc-learning-site\/en\/guides\/index\.html#catalog"/u);
  assert.match(homepage, /src="\/ai-pdlc-learning-site\/en\/hero\.png"/u);
  assert.match(homepage, /data-src="\.\.\/lazy\.png" data-href="\.\/opaque"/u);
  assert.match(homepage, /const href = "\.\/script-target";/u);
  for (const locale of ['en', 'ru'] as const) {
    const switchHref: string | undefined = new RegExp(
      `<a href="([^"]+)" lang="${locale}"`,
      'u',
    ).exec(homepage)?.[1];
    if (!switchHref) throw new Error(`Missing ${locale} fallback link on the root page`);
    assert.equal(
      new URL(switchHref, 'https://apolenkov.github.io/ai-pdlc-learning-site/').pathname,
      `/ai-pdlc-learning-site/${locale}/`,
    );
  }
  assert.ok(oldCatalog);
  const legacyTarget = /http-equiv="refresh" content="0;url=([^"]+)"/u.exec(oldCatalog)?.[1];
  assert.ok(legacyTarget);
  assert.equal(
    new URL(legacyTarget, 'https://apolenkov.github.io/ai-pdlc-learning-site/guides/index.html')
      .pathname,
    '/ai-pdlc-learning-site/ru/guides/index.html',
  );
  assert.match(
    oldCatalog,
    /target\.search=location\.search;if\(location\.hash\)target\.hash=location\.hash/u,
  );
  assert.match(oldCatalog, /Русская версия страницы/u);
});

await test('a page without a Hebrew catalog sends Hebrew readers to the Russian page', async () => {
  const page = (text: string): string =>
    `<!doctype html><html><head></head><body><main>${text}</main></body></html>`;
  const entries = await siteOf([
    ['guides/not-translated.html', page('Git basics'), page('Основы Git')],
  ]);
  const hebrew = entries.find((item) => item.path === 'he/guides/not-translated.html');
  assert.ok(hebrew && 'content' in hebrew);
  const fallbackTarget = /http-equiv="refresh" content="0;url=([^"]+)"/u.exec(hebrew.content)?.[1];
  assert.ok(fallbackTarget);
  assert.equal(
    new URL(
      fallbackTarget,
      'https://apolenkov.github.io/ai-pdlc-learning-site/he/guides/not-translated.html',
    ).pathname,
    '/ai-pdlc-learning-site/ru/guides/not-translated.html',
  );
});

await test('a page that only one edition has stops the build', async () => {
  await assert.rejects(
    addBilingualRoutes([entry('index.html', '<html lang="en"></html>')], [], root),
    /The Russian edition has no index\.html/u,
  );
});

await test('a file without its own Hebrew version is the Russian one, a browser script is the English one', async () => {
  const pair = (path: string): [string, string, string] => [path, `${path} en`, `${path} ru`];
  const files = pagesOf(await siteOf([pair('guides/intent.md'), pair('course-map.js')]));
  assert.deepEqual(
    ['', 'en/', 'ru/', 'he/'].flatMap((prefix) =>
      ['guides/intent.md', 'course-map.js'].map((path) => [
        prefix + path,
        files.get(prefix + path),
      ]),
    ),
    [
      ['guides/intent.md', 'guides/intent.md ru'],
      ['course-map.js', 'course-map.js ru'],
      ['en/guides/intent.md', 'guides/intent.md en'],
      ['en/course-map.js', 'course-map.js en'],
      ['ru/guides/intent.md', 'guides/intent.md ru'],
      ['ru/course-map.js', 'course-map.js ru'],
      ['he/guides/intent.md', 'guides/intent.md ru'],
      ['he/course-map.js', 'course-map.js en'],
    ],
  );
});

await test('relative directory redirects resolve to the correct locale home', async () => {
  const redirect = (target: string): string =>
    `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=${target}"></head><body></body></html>`;
  const entries = await siteOf([
    ['guides/dot.html', redirect('.'), redirect('.')],
    ['guides/parent.html', redirect('..'), redirect('..')],
  ]);
  const content = pagesOf(entries);
  const expected = [
    ['guides/dot.html', '/ai-pdlc-learning-site/ru/guides/'],
    ['en/guides/dot.html', '/ai-pdlc-learning-site/en/guides/'],
    ['ru/guides/dot.html', '/ai-pdlc-learning-site/ru/guides/'],
    ['guides/parent.html', '/ai-pdlc-learning-site/ru/'],
    ['en/guides/parent.html', '/ai-pdlc-learning-site/en/'],
    ['ru/guides/parent.html', '/ai-pdlc-learning-site/ru/'],
  ] as const;
  for (const [path, expectedPath] of expected) {
    const html = content.get(path);
    assert.ok(html, `${path} is emitted`);
    const target = /http-equiv="refresh" content="0;url=([^"]+)"/u.exec(html)?.[1];
    assert.ok(target, `${path} has a redirect target`);
    assert.equal(
      new URL(target, `https://apolenkov.github.io/ai-pdlc-learning-site/${path}`).pathname,
      expectedPath,
      path,
    );
  }
});

await test('shared language switch preserves the current query and fragment', () => {
  assert.match(languageSwitchScript, /destination\.search\s*=\s*location\.search/u);
  assert.match(languageSwitchScript, /destination\.hash\s*=\s*location\.hash/u);
  assert.match(languageSwitchScript, /addEventListener\('hashchange',\s*syncLanguageLinks\)/u);
  assert.match(languageSwitchScript, /addEventListener\('popstate',\s*syncLanguageLinks\)/u);
  assert.match(languageSwitchScript, /menu\.addEventListener\('toggle',\s*syncLanguageLinks\)/u);
  assert.match(languageSwitchScript, /\.language-switch a/u);
});

await test('every shared static asset is emitted below each registered locale root', () => {
  assert.deepEqual(bilingualStaticFiles(['site-nav.css', 'favicon.svg']), [
    'en/site-nav.css',
    'en/favicon.svg',
    'ru/site-nav.css',
    'ru/favicon.svg',
    'he/site-nav.css',
    'he/favicon.svg',
  ]);
});

await test('the normal site build publishes English at the root and paired pilot routes', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'bilingual-pilot-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildLearningSite(output);

  const read = (path: string): Promise<string> => readFile(join(output, path), 'utf8');
  const rootPage = await read('index.html');
  const englishHome = await read('en/index.html');
  const russianHome = await read('ru/index.html');
  const englishCatalog = await read('en/guides/index.html');
  const russianCatalog = await read('ru/guides/index.html');
  const englishLesson = await read('en/guides/p1-zachem.html');
  const russianLesson = await read('ru/guides/p1-zachem.html');
  const englishExample = await read('en/guides/examples/intent-plan/strong-intent.html');
  const russianExample = await read('ru/guides/examples/intent-plan/strong-intent.html');

  for (const page of [rootPage, englishHome, englishCatalog, englishLesson, englishExample])
    assert.match(page, /<html[^>]*lang="en"[^>]*dir="ltr"/u);
  for (const page of [russianHome, russianCatalog, russianLesson, russianExample])
    assert.match(page, /<html[^>]*lang="ru"[^>]*dir="ltr"/u);
  assert.match(rootPage, /href="\/ai-pdlc-learning-site\/en\/guides\/index\.html/u);
  assert.match(rootPage, /<h1>One path from intent to a working product<\/h1>/u);
  assert.match(englishHome, /<h1>One path from intent to a working product<\/h1>/u);
  assert.match(russianHome, /<h1>Один маршрут от намерения до работающего результата<\/h1>/u);
  assert.match(englishCatalog, /<details class="language-switch"><summary>Language<\/summary>/u);
  assert.match(englishLesson, /<details class="language-switch"><summary>Language<\/summary>/u);
  assert.match(englishExample, /<details class="language-switch"><summary>Language<\/summary>/u);
  const codeBlocks = (html: string): string[] =>
    html.match(/<(?:pre|code)\b[^>]*>[\s\S]*?<\/(?:pre|code)>/gu) ?? [];
  // Examples, commit messages and placeholders are in the language of the page; the number of blocks is the same.
  const commands = (html: string): string[] =>
    codeBlocks(html).filter((block) => !block.startsWith('<pre'));
  assert.equal(commands(englishLesson).length, commands(russianLesson).length);
  assert.doesNotMatch(commands(englishLesson).join(''), /\p{Script=Cyrillic}/u);
  for (const [oldPath, targetPath] of [
    ['guides/index.html', '/ai-pdlc-learning-site/ru/guides/index.html'],
    ['guides/p1-zachem.html', '/ai-pdlc-learning-site/ru/guides/p1-zachem.html'],
  ] as const) {
    const redirect = await read(oldPath);
    const target = /http-equiv="refresh" content="0;url=([^"]+)"/u.exec(redirect)?.[1];
    if (!target) throw new Error(`Missing redirect target for ${oldPath}`);
    assert.equal(
      new URL(target, `https://apolenkov.github.io/ai-pdlc-learning-site/${oldPath}`).pathname,
      targetPath,
    );
  }
});
