import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { usesCourseFont } from '../../i18n/bilingual/bilingual-ui.ts';
import { planLearningSite } from './build-learning-pages.ts';
import type { SiteEntry } from './pages/course-pages.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PAGES = resolve(ROOT, 'docs/pages/sdlc-development');
const SITE = new URL('https://site.test/ai-pdlc-learning-site/');
const LOCALE_PREFIXES = ['', 'en/', 'ru/', 'he/'];
const FONT_FILES = [
  'fonts/inter-latin.woff2',
  'fonts/inter-cyrillic.woff2',
  'fonts/LICENSE-Inter-OFL.txt',
];
const REDIRECT = /<meta\s+http-equiv="refresh"/iu;
const HTML_LANGUAGE = /<html\b[^>]*\blang=["']([a-z]{2})["']/iu;
const LINK_TAG = /<link\b[^>]*>/giu;
const ATTR = /\b([\w-]+)="([^"]*)"/gu;
const SCALE_PROPERTY = /(--course-(?:text|radius|shadow|space)-[\w-]+)\s*:\s*([^;]+);/gu;
const FONT_URL = /url\(\s*["']?([^"')]+)["']?\s*\)/gu;

const entryBytes = async (entry: SiteEntry): Promise<Buffer> =>
  'content' in entry ? Buffer.from(entry.content, 'utf8') : readFile(entry.from);

const entryText = async (entry: SiteEntry): Promise<string> =>
  'content' in entry ? entry.content : readFile(entry.from, 'utf8');

const attributesOf = (tag: string): Map<string, string> => {
  const found = new Map<string, string>();
  for (const [, name, value] of tag.matchAll(ATTR))
    if (name && value !== undefined) found.set(name, value);
  return found;
};

const linksOf = (html: string, rel: string): Map<string, string>[] => {
  const links: Map<string, string>[] = [];
  for (const [tag] of html.matchAll(LINK_TAG)) {
    const attributes = attributesOf(tag);
    if (attributes.get('rel') === rel && attributes.get('href')) links.push(attributes);
  }
  return links;
};

const publishedPath = (pagePath: string, href: string): string | undefined => {
  const url = new URL(href, new URL(pagePath, SITE));
  if (url.origin !== SITE.origin || !url.pathname.startsWith(SITE.pathname)) return undefined;
  return url.pathname.slice(SITE.pathname.length);
};

/** Every page of the site a reader can open, redirects left out. */
const planPages = async (): Promise<{
  published: ReadonlySet<string>;
  pages: readonly { path: string; html: string }[];
}> => {
  const plan = await planLearningSite();
  const pages: { path: string; html: string }[] = [];
  for (const entry of plan.filter(({ path }) => path.endsWith('.html'))) {
    const html = await entryText(entry);
    if (!REDIRECT.test(html)) pages.push({ path: entry.path, html });
  }
  return { published: new Set(plan.map(({ path }) => path)), pages };
};

await test('the site publishes the Inter files and the license in every language folder', async () => {
  const plan = await planLearningSite();
  const byPath = new Map(plan.map((entry) => [entry.path, entry]));
  for (const prefix of LOCALE_PREFIXES) {
    for (const file of FONT_FILES) {
      const entry = byPath.get(prefix + file);
      assert.ok(entry, `missing ${prefix + file}`);
      assert.deepEqual(
        await entryBytes(entry),
        await readFile(resolve(PAGES, file)),
        prefix + file,
      );
    }
  }
  const tokens = byPath.get('tokens-base.css');
  assert.ok(tokens, 'missing tokens-base.css');
  const css = await entryText(tokens);
  assert.match(css, /@font-face\s*\{[^}]*font-display:\s*swap[^}]*\}/u, 'font-display: swap');
  assert.match(css, /@font-face\s*\{[^}]*unicode-range:[^}]*\}/u, 'unicode-range');
  for (const [, href] of css.matchAll(FONT_URL)) {
    if (!href) continue;
    const target = publishedPath('tokens-base.css', href);
    assert.ok(target && byPath.has(target), `font url ${href} is a published local file`);
  }
});

await test('course pages link buttons.css and pages without the course font do not', async () => {
  const { published, pages } = await planPages();
  let checked = 0;
  let withoutCourseFont = 0;
  for (const { path, html } of pages) {
    const buttonsLink = linksOf(html, 'stylesheet').find((attributes) =>
      attributes.get('href')?.endsWith('buttons.css'),
    );
    if (!usesCourseFont(html)) {
      withoutCourseFont += 1;
      assert.equal(buttonsLink, undefined, `${path}: page without course font has no buttons`);
      continue;
    }
    checked += 1;
    assert.ok(buttonsLink, `${path}: buttons.css link`);
    const href = buttonsLink.get('href') ?? '';
    const target = publishedPath(path, href);
    assert.ok(target && published.has(target), `${path}: buttons.css resolves to a page asset`);
  }
  assert.ok(checked > 50, `checked pages: ${checked}`);
  assert.ok(withoutCourseFont > 0, `pages without course font: ${withoutCourseFont}`);
});

await test('course pages preload Inter files according to their language and others do not', async () => {
  const { published, pages } = await planPages();
  let checked = 0;
  let withoutCourseFont = 0;
  for (const { path, html } of pages) {
    const preloads = linksOf(html, 'preload').filter(
      (attributes) =>
        attributes.get('as') === 'font' && attributes.get('href')?.includes('fonts/inter-'),
    );
    const hrefs = preloads.map((attributes) => attributes.get('href') ?? '');
    if (!usesCourseFont(html)) {
      withoutCourseFont += 1;
      assert.deepEqual(hrefs, [], `${path}: page without course font preloads no font`);
      continue;
    }
    const language = HTML_LANGUAGE.exec(html)?.[1];
    assert.ok(language, `${path}: html language`);
    assert.ok(
      hrefs.some((href) => href.endsWith('fonts/inter-latin.woff2')),
      `${path}: latin preload`,
    );
    assert.equal(
      hrefs.some((href) => href.endsWith('fonts/inter-cyrillic.woff2')),
      language === 'ru',
      `${path}: cyrillic preload only on Russian pages`,
    );
    for (const href of hrefs) {
      const target = publishedPath(path, href);
      const isFont =
        target !== undefined &&
        (target.endsWith('fonts/inter-latin.woff2') ||
          target.endsWith('fonts/inter-cyrillic.woff2'));
      assert.ok(isFont && target !== undefined && published.has(target), href);
    }
    checked += 1;
  }
  assert.ok(checked > 50, `checked pages: ${checked}`);
  assert.ok(withoutCourseFont > 0, `pages without course font: ${withoutCourseFont}`);
});

await test('the third-party notices name the site fonts and the license beside them', async () => {
  const notice = await readFile(resolve(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  for (const phrase of [
    'docs/pages/sdlc-development/fonts/',
    'inter-latin.woff2',
    'inter-cyrillic.woff2',
    'LICENSE-Inter-OFL.txt',
    'Inter 4.001',
    'https://github.com/rsms/inter',
  ])
    assert.ok(notice.includes(phrase), `THIRD_PARTY_NOTICES.md names ${phrase}`);
});

await test('the scale variables are defined once and the type scale has nine distinct values', async () => {
  const [tokens, frame] = await Promise.all([
    readFile(resolve(PAGES, 'tokens-base.css'), 'utf8'),
    readFile(resolve(PAGES, 'site-nav-frame.css'), 'utf8'),
  ]);
  const names = new Map<string, string>();
  for (const css of [tokens, frame])
    for (const [, name, value] of css.matchAll(SCALE_PROPERTY)) {
      assert.ok(name && value, 'a scale declaration has a name and a value');
      assert.equal(names.has(name), false, `${name} is defined once`);
      names.set(name, value.trim());
    }
  const textNames = [
    '--course-text-display',
    '--course-text-h1',
    '--course-text-h1-s',
    '--course-text-h1-xs',
    '--course-text-h3',
    '--course-text-lead',
    '--course-text-body',
    '--course-text-small',
    '--course-text-note',
  ];
  const textValues = textNames.map((name) => names.get(name));
  assert.deepEqual(
    new Set(textValues.filter((value) => value !== undefined)).size,
    textNames.length,
    'nine distinct type sizes',
  );
  for (const name of [
    '--course-radius-pill',
    '--course-shadow-pop',
    '--course-space-12',
    '--course-space-16',
    '--course-space-24',
  ])
    assert.ok(names.has(name), `${name} is defined`);
  const spacing = [...names]
    .filter(([name]) => name.startsWith('--course-space-'))
    .map(([, value]) => value);
  assert.equal(new Set(spacing).size, spacing.length, 'spacing steps are distinct');
});
