import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

/** Examples that no lesson links to keep the way back to the course. */
const WITHOUT_LESSON = ['credit-calculator-intents/README.html', 'intent-plan/weak-intent.html'];
/** The sample wiki export and the deck keep tables of their own. */
const OWN_TABLES = /confluence-page\.html$|analytics-process-sdd\.html$/u;

const htmlFiles = async (folder: string): Promise<string[]> =>
  (await readdir(folder, { recursive: true }))
    .filter((name) => name.endsWith('.html'))
    .map((name) => name.replaceAll('\\', '/'))
    .toSorted();

/** The pages a page links to, as paths from the root of the site. */
const linksOf = (path: string, html: string): Set<string> =>
  new Set(
    [...html.matchAll(/<a\b[^>]*\shref="([^"#?]+)/gu)].map(([, href = '']) =>
      posix.join(posix.dirname(path), href),
    ),
  );

/** The addresses of the links of a block of a page, as paths from the root of the site. */
const blockLinks = (path: string, html: string, name: string): string[] => {
  const block = new RegExp(`<nav class="${name}"[\\s\\S]*?</nav>`, 'u').exec(html)?.[0] ?? '';
  return [...linksOf(path, block)];
};

/** The one link under an example and the last link of its path lead to a lesson that links to it. */
const checkExample = async (output: string, path: string): Promise<void> => {
  const html = await readFile(join(output, path), 'utf8');
  if (html.includes('http-equiv="refresh"')) return; // an old address that only forwards
  const back = blockLinks(path, html, 'footer-nav');
  assert.equal(back.length, 1, `${path}: links under the example ${back.join(' ')}`);
  const [lesson = ''] = back;
  const source = await readFile(join(output, lesson), 'utf8');
  assert.match(source, /<body\b[^>]*\sdata-stage=/u, `${path}: the link back leads to ${lesson}`);
  // A lesson may link to the file to download instead of its page.
  const links = linksOf(lesson, source);
  assert.ok(
    links.has(path) || links.has(path.replace(/\.html$/u, '.md')),
    `${path}: ${lesson} does not link to it`,
  );
  // The sample wiki export imitates another site and has no path of this one.
  if (!OWN_TABLES.test(path))
    assert.equal(blockLinks(path, html, 'site-crumbs').at(-1), lesson, `${path}: the path`);
};

/** Cells whose text is wider than the cell, and cells that leave the screen. */
const clippedCells = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    document.querySelectorAll('details').forEach((fold) => {
      fold.setAttribute('open', '');
    });
    return [...document.querySelectorAll<HTMLElement>('tbody :is(th, td)')]
      .filter((cell) => cell.checkVisibility())
      .filter((cell) => {
        const box = cell.getBoundingClientRect();
        const wide = [cell, ...cell.querySelectorAll<HTMLElement>('*')].some(
          (node) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1,
        );
        return wide || box.left < -1 || box.right > window.innerWidth + 1;
      })
      .map((cell) => cell.textContent.trim().slice(0, 40));
  });

/** What is wrong with the tables that a phone shows as cards, once their folds are open. */
const cardProblems = (page: Page): Promise<string[]> =>
  page.$$eval('table[data-cards]', (tables) => {
    const plain = (text: string | null): string => (text ?? '').replace(/\s+/gu, ' ').trim();
    const shown = (node: Element, part: '::before'): boolean => {
      const style = getComputedStyle(node, part);
      return !['none', 'normal', '""'].includes(style.content) && style.display !== 'none';
    };
    const badCell = (cell: HTMLTableCellElement, name: string): boolean => {
      if (plain(cell.getAttribute('data-label')) !== name) return true;
      return name !== '' && cell.checkVisibility() && !shown(cell, '::before');
    };
    const badCells = (table: Element): string[] => {
      const names = [...table.querySelectorAll('thead th')].map((th) => plain(th.textContent));
      return [...table.querySelectorAll<HTMLTableRowElement>('tbody tr')].flatMap((row) =>
        [...row.cells]
          .filter((cell, column) => badCell(cell, names[column] ?? ''))
          .map((cell) => `column of ${plain(cell.textContent).slice(0, 40)}`),
      );
    };
    const hint = '.reference-table-hint, .meta-table-hint';
    const hints = [...document.querySelectorAll(hint)]
      .filter((node) => node.checkVisibility())
      .map((node) => `hint: ${plain(node.textContent)}`);
    const captions = tables
      .filter((table) => table.matches('.course-figure__table') && shown(table, '::before'))
      .map(() => 'hint above a table of a figure');
    return [...hints, ...captions, ...tables.flatMap(badCells)];
  });

/** The title of the strip, when a part of it is not on the screen. */
const clippedTitle = (page: Page): Promise<string> =>
  page.evaluate(() => {
    document.documentElement.style.fontSize = '160%';
    const title = document.querySelector<HTMLElement>('.course-route__title-text');
    if (!title) return 'no title';
    const fits =
      title.scrollWidth <= title.clientWidth + 1 && title.scrollHeight <= title.clientHeight + 1;
    return fits ? '' : title.textContent;
  });

const checkExamples = async (output: string, locale: string, pages: string[]): Promise<void> => {
  const examples = pages.filter(
    (path) => path.startsWith('guides/examples/') && !WITHOUT_LESSON.some((n) => path.endsWith(n)),
  );
  assert.ok(examples.length > 10, locale);
  for (const path of examples) await checkExample(output, `${locale}/${path}`);
};

/** A page with a table or with the strip, read at the width of a phone. */
const checkOnPhone = async (
  { output, origin, page }: Readonly<{ output: string; origin: string; page: Page }>,
  path: string,
): Promise<void> => {
  const html = await readFile(join(output, path), 'utf8');
  const table = /<table\b/u.test(html) && !OWN_TABLES.test(path);
  const strip = html.includes('class="course-route"');
  if (!table && !strip) return;
  await page.goto(`${origin}/${path}`, { waitUntil: 'load' });
  if (table) {
    assert.deepEqual(await clippedCells(page), [], path);
    assert.deepEqual(await cardProblems(page), [], path);
  }
  if (strip) assert.equal(await clippedTitle(page), '', path);
};

/** The rules of the lesson steps leave the boxes of the other pages alone. */
const checkForeignBoxes = async (page: Page, address: string): Promise<void> => {
  await page.goto(address, { waitUntil: 'load' });
  const paddings = await page.$$eval('.terminal-copy, .beginner-extra__body', (boxes) =>
    boxes.map((box) => getComputedStyle(box).paddingInlineStart),
  );
  assert.ok(paddings.length > 0, address);
  assert.ok(!paddings.includes('0px'), `${address}: a box lost its padding`);
};

await test('examples lead back to their lesson, and a phone reads tables and titles whole', async (t) => {
  const site = await openBuiltSitePage(t, 'phone-reading-');
  await site.page.setViewport({ width: 360, height: 740 });
  for (const locale of ['en', 'ru', 'he']) {
    const pages = await htmlFiles(join(site.output, locale));
    await checkExamples(site.output, locale, pages);
    for (const path of pages) await checkOnPhone(site, `${locale}/${path}`);
  }
  await checkForeignBoxes(site.page, `${site.origin}/en/guides/p4-metarepository.html`);
});
