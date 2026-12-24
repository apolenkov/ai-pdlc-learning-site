import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const LABELS = {
  en: { all: 'All stages', steps: 'all steps' },
  ru: { all: 'Все этапы', steps: 'все шаги' },
  he: { all: 'כל השלבים', steps: 'כל הצעדים' },
} as const;
const STAGE_PAGES = ['index.html', 'preparation.html', 'intent.html'];

interface Seen {
  /** Texts of the links of the path that the reader can see. */
  path: string[];
  /** Addresses of the path, and the parts of it that are neither a link nor the current page. */
  addresses: string[];
  dead: string[];
  inside: boolean;
  hidden: number;
}

/** What a reader sees right after the page loads, without scrolling. */
const readPage = (page: Page): Promise<Seen> =>
  page.evaluate(() => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.site-crumbs a')];
    return {
      path: links
        .filter((link) => link.checkVisibility() && link.getBoundingClientRect().height > 0)
        .map((link) => link.textContent.trim()),
      addresses: links.map((link) => link.href),
      dead: [...document.querySelectorAll('.site-crumbs li:not([aria-current])')]
        .filter((item) => item.querySelector('a[href]') === null)
        .map((item) => item.textContent.trim()),
      inside: document.querySelector('[data-global-nav][data-place$="location"]') !== null,
      hidden: [...document.querySelectorAll('main *')].filter(
        (node) => getComputedStyle(node).opacity === '0' && node.textContent.trim() !== '',
      ).length,
    };
  });

const isLesson = async (path: string): Promise<boolean> =>
  /<body\b[^>]*\sdata-stage="/u.test(await readFile(path, 'utf8'));

const lessonFiles = async (guides: string): Promise<string[]> => {
  const files = (await readdir(guides)).filter((name) => name.endsWith('.html'));
  const lessons = await Promise.all(files.map((file) => isLesson(join(guides, file))));
  return files.filter((_file, index) => lessons[index]);
};

type Locale = keyof typeof LABELS;

const checkSeen = (seen: Seen, locale: Locale, label: string): void => {
  const [first, second = ''] = seen.path;
  assert.equal(first, LABELS[locale].all, `${label}: the way to all stages`);
  assert.equal(
    second.endsWith(`· ${LABELS[locale].steps}`),
    seen.inside,
    `${label}: the way to all steps, "${second}"`,
  );
  assert.deepEqual(seen.dead, [], `${label}: parts of the path that cannot be pressed`);
  assert.equal(seen.hidden, 0, `${label}: text hidden until scrolled to`);
};

/** The column of stages: seven links, and the stage of the page marked; the preparation marks none. */
const checkColumn = async (page: Page, file: string, label: string): Promise<string[]> => {
  // Only the pages of the stages have the column, and only a wide screen shows it.
  if (!STAGE_PAGES.includes(file) || (page.viewport()?.width ?? 0) < 1024) return [];
  const links = await page.$$eval('.stage-aside a', (all) =>
    all.map((link) => ({
      address: link.href,
      current: link.hasAttribute('aria-current'),
      shown: link.checkVisibility(),
    })),
  );
  assert.equal(links.filter((link) => link.shown).length, 7, `${label}: the column of stages`);
  const marked = links.filter((link) => link.current).map((link) => link.address);
  const expected = file === 'preparation.html' ? [] : [page.url()];
  assert.deepEqual(marked, expected, `${label}: the current stage`);
  return links.map((link) => link.address);
};

/** Each address of the paths leads to a built page. */
const checkAddresses = async (output: string, addresses: ReadonlySet<string>): Promise<void> => {
  for (const address of addresses) {
    const { pathname } = new URL(address);
    await access(join(output, pathname.endsWith('/') ? `${pathname}index.html` : pathname));
  }
};

/** What is under the number, the name, two empty corners and the second link of every row of «Stages». */
const pressRows = (page: Page): Promise<string[][]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('.site-stages__row')].map((row) => {
      row.scrollIntoView({ block: 'center' });
      const at = (x: number, y: number): string =>
        document.elementFromPoint(x, y)?.closest('a')?.id ?? 'nothing';
      const middle = (selector: string): string => {
        const box = row.querySelector(selector)?.getBoundingClientRect();
        return box ? at(box.left + box.width / 2, box.top + box.height / 2) : 'no part';
      };
      const box = row.getBoundingClientRect();
      return [
        row.querySelector('a[id$="-learning"]')?.id ?? 'no link',
        middle('.site-stages__sign'),
        middle('b'),
        at(box.left + 3, box.top + 3),
        at(box.right - 3, box.bottom - 3),
        middle('a[id$="-levels"]'),
      ];
    }),
  );

/** A press on the name of a stage, as a reader makes it: the link lies over the name. */
const pressName = async (page: Page): Promise<void> => {
  const name = await page.$('.site-stages__row b');
  const box = await name?.boundingBox();
  assert.ok(box);
  await Promise.all([
    page.waitForNavigation(),
    page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
  ]);
};

const checkStagesMenu = async (page: Page, width: number, label: string): Promise<void> => {
  await page.click(width < 760 ? '.site-topbar [aria-expanded]' : '.site-stages-open');
  const rows = await pressRows(page);
  assert.equal(rows.length, 7, label);
  for (const [learning = '', sign, name, start, end, levels] of rows) {
    assert.deepEqual([sign, name, start, end], Array(4).fill(learning), `${label}: ${learning}`);
    assert.equal(levels, learning.replace(/-learning$/u, '-levels'), label);
  }
  await pressName(page);
  assert.match(page.url(), /\/guides\/intent\.html$/u, `${label}: a press on a name`);
};

await test('the way back, the menu of stages and the text of the course pages', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'lesson-navigation-');
  const lessons = await lessonFiles(join(output, 'en/guides'));
  assert.equal(lessons.length, 21);
  const visits = (['en', 'ru', 'he'] as const).flatMap((locale) =>
    [1440, 360].flatMap((width) =>
      [...STAGE_PAGES, ...lessons].map((file) => ({ locale, width, file })),
    ),
  );
  const addresses = new Set<string>();

  for (const { locale, width, file } of visits) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${origin}/${locale}/guides/${file}`, { waitUntil: 'load' });
    const label = `${locale}/${file} at ${width}px`;
    const seen = await readPage(page);
    checkSeen(seen, locale, label);
    seen.addresses.forEach((address) => addresses.add(address));
    (await checkColumn(page, file, label)).forEach((address) => addresses.add(address));
    if (file === 'index.html') await checkStagesMenu(page, width, label);
  }
  await checkAddresses(output, addresses);
});
