import assert from 'node:assert/strict';
import type { Dirent } from 'node:fs';
import { access, readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { readAnalyticsDeck } from './analytics-deck-source.ts';

const read = (name: string): Promise<string> =>
  readFile(new URL(`../../../../docs/pages/sdlc-development/${name}`, import.meta.url), 'utf8');
const deck = readAnalyticsDeck();
const [guide, metarepository, mapRhythm] = await Promise.all([
  read('guides/guide.css'),
  read('guides/metarepository.css'),
  read('guides/learning-enhancements/08-course-map-and-rhythm.css'),
]);
const rule = (source: string, selector: string): string =>
  new RegExp(`^\\s*${selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')} \\{([^}]*)\\}`, 'mu').exec(
    source,
  )?.[1] ?? '';

/** A declaration that lets a word lose letters at the line end. */
const BREAKS_WORD = /(?:overflow-wrap|word-break)\s*:\s*(?:anywhere|break-word|break-all)\b/u;
/** A heading rule: the selector names h1 or h2 as a whole level, not a class such as `.h1-legacy`. */
const HEADING_SELECTOR = /(?:^|[\s,>+~(])h[12](?=[\s,.:>+~)]|$)/u;
/** A container whose `overflow-wrap: anywhere` every heading inside it inherits unless its own rule says `normal`:
 * the LAST compound of a selector is html, body, main or .meta-content (classes and pseudo-classes allowed on it). */
const CONTAINER_LAST = /^(?:(?:html|body|main)(?:[.:#[][^\s]*)?|\.meta-content(?:[:[][^\s]*)?)$/u;
const isContainer = (selector: string): boolean =>
  selector.split(/,(?![^(]*\))/u).some((part) =>
    CONTAINER_LAST.test(
      part
        .trim()
        .split(/[\s>+~]+/u)
        .pop() ?? '',
    ),
  );
const KEEPS_WORD = /overflow-wrap\s*:\s*normal\b/u;
const pagesRoot = new URL('../../../../docs/pages/sdlc-development/', import.meta.url);

interface Style {
  file: string;
  css: string;
}

/** Style sources the directory holds: sheets, `<style>` blocks of pages, and everything below. */
async function stylesUnder(dir: URL): Promise<Style[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const sheets = await Promise.all(entries.map((entry) => stylesOfEntry(dir, entry)));
  return sheets.flat();
}

/** Style sources the entry publishes: a directory recurses, a css file is one sheet, a page its blocks. */
async function stylesOfEntry(dir: URL, entry: Dirent): Promise<Style[]> {
  const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
  if (entry.isDirectory()) return stylesUnder(url);
  const file = decodeURIComponent(url.pathname);
  if (entry.name.endsWith('.css')) return [{ file, css: await readFile(url, 'utf8') }];
  if (!entry.name.endsWith('.html')) return [];
  const html = await readFile(url, 'utf8');
  // The regular expression makes the group match, so the default stays out of reach.
  return [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/giu)].map(([, css = '']) => ({
    file,
    css,
  }));
}

async function pageStyles(): Promise<Style[]> {
  return stylesUnder(pagesRoot);
}

await test('long words in deck cards wrap inside the card instead of crossing its border', () => {
  for (const selector of ['.file-tile code', '.level-actions span', '.local-flow .card-copy'])
    assert.match(rule(deck, selector), /overflow-wrap: anywhere/u, selector);
  assert.match(
    deck,
    /@media \(max-width: 1023px\) \{[^@]*?\.local-flow \.stage \{ padding-inline: var\(--space-2\); \}/u,
    'the seven-stage strip gives its cards room on a tablet',
  );
});

await test('the stylesheet for the retired scales page is absent from the source tree', async () => {
  await assert.rejects(
    access(new URL('../../../../docs/pages/sdlc-development/environment.css', import.meta.url)),
    { code: 'ENOENT' },
    'environment.css went with the section; its scale levels no longer exist',
  );
});

await test('course and guide headings keep a word whole', () => {
  const heroHeading = rule(guide, 'body:not(.route-page, .calculator-page) .hero h1');
  assert.match(heroHeading, /overflow-wrap: normal/u, 'the guide heading keeps words whole');
  assert.match(heroHeading, /hyphens: manual/u, 'the guide heading keeps words whole');
});

/** A heading rule that breaks words in one stylesheet rule of the page, as an offender line. */
const headingOffenders = ({ file, css }: Style): string[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//gu, '').matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
    .filter(([, selector = '']) => HEADING_SELECTOR.test(selector))
    .filter(([, , body = '']) => BREAKS_WORD.test(body))
    .map(([, selector = '']) => `${file}: ${selector.trim()}`);

await test('no h1/h2 rule in page styles makes a heading break a word', async () => {
  const offenders = (await pageStyles()).flatMap(headingOffenders);
  assert.deepEqual(
    offenders,
    [],
    'headings keep words whole; anywhere/break-word stays for cards and cells',
  );
});

/** True when one of the rules names the heading level and keeps its words whole. */
const keepsWords = (rules: RegExpMatchArray[], level: string): boolean =>
  rules.some(
    ([, selector = '', body = '']) =>
      new RegExp(`(?:^|[\\s,>+~(])${level}(?=[\\s,.:>+~)]|$)`, 'u').test(selector) &&
      KEEPS_WORD.test(body),
  );

/** Headings that inherit a word-breaking container without their own `overflow-wrap: normal`. */
const containerOffenders = ({ file, css }: Style): string[] => {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//gu, '').matchAll(/([^{}]+)\{([^{}]*)\}/gu)];
  const breaksInContainer = rules.some(
    ([, selector = '', body = '']) => isContainer(selector) && BREAKS_WORD.test(body),
  );
  if (!breaksInContainer) return [];
  return ['h1', 'h2']
    .filter((level) => !keepsWords(rules, level))
    .map((level) => `${file}: ${level} inherits a word-breaking container`);
};

await test('a container that lets words break gives h1 and h2 their own overflow-wrap: normal (confluence-page, meta-content)', async () => {
  const offenders = (await pageStyles()).flatMap(containerOffenders);
  assert.deepEqual(
    offenders,
    [],
    'a heading inside a breaking container needs its own overflow-wrap: normal rule',
  );
});

await test('metarepository: the short repository name stays intact without changing its spelling', async () => {
  assert.match(metarepository, /\.meta-content \.meta-token \{\s*white-space: nowrap;\s*\}/u);
  assert.match(
    await read('guides/metarepository.md'),
    /<h3 class="meta-token">meta-repo<\/h3>/u,
    'the diagram heading carries the nowrap token as well as the prose insertions',
  );
  for (const file of ['guides/metarepository.md', 'guides/metarepository/01-steps.md']) {
    const markdown = await read(file);
    assert.match(markdown, /<code class="meta-token">meta-repo<\/code>/u);
    assert.doesNotMatch(markdown, /`meta-repo`/u);
  }
});

await test('course map heading links override arbitrary word wrapping', () => {
  const heading = rule(mapRhythm, '.course-map__body h3 a');
  assert.match(heading, /overflow-wrap:\s*normal/u);
  assert.doesNotMatch(heading, BREAKS_WORD);
});
