import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  languageOf,
  mountNotFound,
  resumeHref,
} from '../../../docs/pages/sdlc-development/not-found.ts';
import { PROGRESS_KEY } from '../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import { PUBLIC_BASE_PATH } from '../../i18n/bilingual/bilingual-locales.ts';
import { memoryStorage } from '../navigation/progress/progress-test-support.ts';
import { notFoundEntries, renderNotFoundPage } from './not-found-page.ts';

const ROOT = resolve(import.meta.dirname, '../../..');
const base = '/site/';
const returning = () =>
  memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: {},
      place: { stage: '1', at: 10, section: { anchor: 'step-02', number: 2 } },
    }),
  });

await test('one page speaks three languages and takes everything from the site root', async () => {
  const page = renderNotFoundPage(ROOT);
  assert.deepEqual(
    [...page.matchAll(/<section class="reference-intro" lang="(\w+)" dir="(\w+)">/gu)].map(
      ([, lang = '', dir = '']) => `${lang} ${dir}`,
    ),
    ['en ltr', 'ru ltr', 'he rtl'],
  );
  for (const heading of ['Page not found', 'Страница не найдена', 'הדף לא נמצא'])
    assert.ok(page.includes(`<h1>${heading}</h1>`), heading);
  // The page answers for addresses at any depth: a relative link would break there.
  const links = [...page.matchAll(/\b(?:href|src)="([^"]+)"/gu)].map(([, link = '']) => link);
  for (const link of links) assert.ok(link.startsWith(PUBLIC_BASE_PATH), link);
  for (const locale of ['en', 'ru', 'he'])
    assert.ok(links.includes(`${PUBLIC_BASE_PATH}${locale}/index.html#sdlc`), locale);
  assert.match(page, /<title>Page not found · AI PDLC Learning<\/title>/u);
  const entries = await notFoundEntries(ROOT);
  assert.deepEqual(
    entries.map(({ path }) => path),
    ['404.html', 'not-found.css', 'not-found.js'],
  );
});

await test('the language comes from the folder of the address, Russian for an old one without it', () => {
  for (const [path, language] of [
    ['/site/ru/guides/old.html', 'ru'],
    ['/site/he', 'he'],
    ['/site/en/no/such/page', 'en'],
    ['/site/guides/old.html', 'ru'],
    ['/site/roles.htm', 'ru'],
    ['/site/', 'en'],
    ['/elsewhere/ru/page.html', 'en'],
  ] as const)
    assert.equal(languageOf(path, base), language, path);
});

await test('a returning reader resumes the last lesson in the language of the address', () => {
  assert.equal(resumeHref('/site/ru/guides/', returning()), '/site/ru/guides/s1-git.html#step-02');
  assert.equal(resumeHref('/site/ru/guides/', memoryStorage()), undefined);
  assert.equal(resumeHref('/site/ru/guides/', null), undefined);
});

/** The parts of the page the script reads, for an address in Hebrew. */
const createPage = () => {
  const classes = new Set(['btn', 'btn--secondary']);
  const attributes = new Map<string, string>();
  const resume = {
    hidden: true,
    setAttribute: (name: string, value: string) => {
      attributes.set(name, value);
    },
  };
  const map = {
    classList: {
      replace: (from: string, to: string) => {
        if (classes.delete(from)) classes.add(to);
      },
    },
  };
  const title = { textContent: 'Page not found · AI PDLC Learning' };
  const block = {
    querySelector: (selector: string) => {
      if (selector === 'h1') return { textContent: 'הדף לא נמצא' };
      return selector === '[data-map]' ? map : resume;
    },
  };
  const ready: (() => void)[] = [];
  const selected: string[] = [];
  const doc = {
    location: { pathname: '/site/he/guides/old.html' },
    documentElement: { lang: 'en', dir: '', dataset: { base } as Record<string, string> },
    addEventListener: (_type: string, listener: () => void) => {
      ready.push(listener);
    },
    querySelector: (selector: string) => {
      selected.push(selector);
      if (selector === 'title') return title;
      return { querySelector: (language: string) => (selected.push(language), block) };
    },
  };
  const load = (): void => {
    for (const listener of ready) listener();
  };
  return { doc, title, resume, attributes, classes, selected, load };
};

await test('the page takes the language of the address and offers one filled button', () => {
  const first = createPage();
  Reflect.apply(mountNotFound, undefined, [first.doc, memoryStorage()]);
  assert.equal(first.doc.documentElement.lang, 'he');
  assert.equal(first.doc.documentElement.dir, 'rtl');
  assert.equal(first.doc.documentElement.dataset.language, 'he');
  first.load();
  assert.deepEqual(first.selected, ['main', '[lang="he"]', 'title']);
  assert.equal(first.title.textContent, 'הדף לא נמצא · AI PDLC Learning');
  assert.equal(first.resume.hidden, true);
  assert.ok(first.classes.has('btn--primary'));

  const again = createPage();
  Reflect.apply(mountNotFound, undefined, [again.doc, returning()]);
  again.load();
  assert.equal(again.resume.hidden, false);
  assert.equal(again.attributes.get('href'), '/site/he/guides/s1-git.html#step-02');
  assert.ok(again.classes.has('btn--secondary'));
});
