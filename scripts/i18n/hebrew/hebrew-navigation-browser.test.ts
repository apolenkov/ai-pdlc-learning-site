import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';

import type { Browser, Page } from 'puppeteer-core';

import { buildLearningSite } from '../../site/build/build-learning-pages.ts';
import {
  launchTestBrowser,
  startSiteServer,
  waitForPaint,
} from '../../site/pages/browser-test-support.ts';
import { findTranslation } from '../core.ts';
import { hebrewDictionary } from './catalogs.ts';

const SDD_PRESENTATION = '/he/analytics-process-sdd.html';

const startHarness = async (
  t: TestContext,
): Promise<{ browser: Browser; page: Page; origin: string; siteDir: string }> => {
  const siteDir = await mkdtemp(join(tmpdir(), 'hebrew-navigation-browser-'));
  await buildLearningSite(siteDir);
  t.after(() => rm(siteDir, { recursive: true, force: true }));
  const { server, origin } = await startSiteServer(siteDir);
  t.after(
    () =>
      new Promise<void>((resolveClose, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolveClose();
        });
      }),
  );
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  return {
    browser,
    page: await browser.newPage(),
    origin,
    siteDir,
  };
};

const exampleNames = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLButtonElement>('.step-example button[aria-label]')].map(
      (button) => ({
        aria: button.getAttribute('aria-label'),
        title: button.getAttribute('title'),
      }),
    ),
  );

const COPY_PREFIX = /^Copy: ([\s\S]*)$/u;
const EXAMPLE_COMMAND =
  /^(?:git|npm|node|openspec|cd|mkdir|touch|cat|test|if|echo|export|source|ls|pwd|printf|curl|jq|rg|grep|find|cp|mv|rm|git\s|npm\s|node\s|openspec\s)/u;
const HEBREW_TEXT = /[\u0590-\u05ff]/u;

/** One example button name: either the whole text or the text after the Copy: prefix is translated. */
const assertNameTranslated = (name: {
  path: string;
  example: number;
  attribute: 'aria' | 'title';
  sourceValue: string | null;
  actualValue: string | null;
  dictionary: Record<string, string>;
}): void => {
  const { path, example, attribute, sourceValue, actualValue, dictionary } = name;
  const at = `${path} example ${example}`;
  if (!sourceValue) {
    assert.equal(actualValue, sourceValue, `${at}: ${attribute}`);
    return;
  }
  const exact = findTranslation(sourceValue, dictionary);
  const command = COPY_PREFIX.exec(sourceValue)?.[1];
  const copied = command === undefined ? undefined : findTranslation(command, dictionary);
  const expected = exact ?? (copied ? `העתקה: ${copied}` : undefined);
  assert.ok(expected, `${at}: full HE ${attribute} translation missing`);
  assert.equal(actualValue, expected, `${at}: ${attribute}`);
  if (command !== undefined && !EXAMPLE_COMMAND.test(command))
    assert.match(actualValue, HEBREW_TEXT, `${at}: HE text`);
};

const assertExampleNames = async (page: Page, origin: string, path: string): Promise<void> => {
  const heDictionary = hebrewDictionary(path.slice(1), process.cwd());
  await page.goto(origin + '/en' + path, { waitUntil: 'networkidle0' });
  const englishNames = await exampleNames(page);
  assert.ok(englishNames.length > 0, `${path}: expected named example controls in EN`);

  await page.goto(origin + '/he' + path, { waitUntil: 'networkidle0' });
  const heNames = await exampleNames(page);
  assert.equal(heNames.length, englishNames.length, `${path}: same example controls in HE`);
  for (const [index, source] of englishNames.entries()) {
    const actual = heNames[index];
    if (actual === undefined) throw new Error(`${path}: no HE name for example ${index + 1}`);
    for (const attribute of ['aria', 'title'] as const)
      assertNameTranslated({
        path,
        example: index + 1,
        attribute,
        sourceValue: source[attribute],
        actualValue: actual[attribute],
        dictionary: heDictionary,
      });
  }
};

const assertCopyState = async (page: Page, origin: string, path: string): Promise<void> => {
  await page.goto(origin + path, { waitUntil: 'networkidle0' });
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.terminal-copy .copy-example[aria-label^="העתקה: "]').length > 0,
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string) => {
          (window as Window & { __he1171Copied?: string }).__he1171Copied = text;
          return Promise.resolve();
        },
      },
    });
  });
  const target = await page.evaluate(() => {
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>('.terminal-copy .copy-example'),
    ];
    const button =
      buttons.find((candidate) =>
        /[А-Яа-яЁё]/u.test(
          candidate.closest('.terminal-copy')?.querySelector('code')?.textContent ?? '',
        ),
      ) ?? buttons[0];
    if (!button) throw new Error('Expected a dynamic copy button');
    const code = button.closest('.terminal-copy')?.querySelector('code');
    if (!code) throw new Error('Expected a code payload for the copy button');
    button.dataset.he1171CopyTarget = 'true';
    return { aria: button.getAttribute('aria-label'), payload: code.textContent };
  });
  await page.locator('.terminal-copy .copy-example[data-he1171-copy-target="true"]').click();
  await page.waitForFunction(() => {
    const button = document.querySelector(
      '.terminal-copy .copy-example[data-he1171-copy-target="true"]',
    );
    const status = button?.closest('.terminal-copy')?.querySelector('.copy-status');
    return button?.textContent === 'הועתק ✓' && status?.textContent === 'הועתק';
  });
  const actual = await page.evaluate(() => {
    const button = document.querySelector(
      '.terminal-copy .copy-example[data-he1171-copy-target="true"]',
    );
    return {
      aria: button?.getAttribute('aria-label'),
      button: button?.textContent,
      status: button?.closest('.terminal-copy')?.querySelector('.copy-status')?.textContent,
      payload: (window as Window & { __he1171Copied?: string }).__he1171Copied,
    };
  });
  assert.equal(actual.aria, target.aria);
  assert.equal(actual.button, 'הועתק ✓');
  assert.equal(actual.status, 'הועתק');
  assert.equal(actual.payload, target.payload, 'copy must preserve the source command exactly');
};

await test('HE SDD presentation language links hit their real targets at 375px', async (t) => {
  const { page, origin } = await startHarness(t);
  await page.setViewport({ width: 375, height: 900 });

  for (const [locale, expectedPath] of [
    ['en', '/en/analytics-process-sdd.html'],
    ['ru', '/ru/analytics-process-sdd.html'],
    ['he', SDD_PRESENTATION],
  ] as const) {
    await page.goto(origin + SDD_PRESENTATION, { waitUntil: 'networkidle0' });
    await page.locator('details.language-switch > summary').click();
    const hit = await page.evaluate((targetLocale) => {
      const anchor = document.querySelector<HTMLAnchorElement>(
        `.language-switch a[lang="${targetLocale}"]`,
      );
      if (!anchor) throw new Error('Expected a real language-switch anchor');
      const rect = anchor.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const hitElement = document.elementFromPoint(x, y);
      const hitAnchor = hitElement?.closest('a');
      return {
        href: new URL(anchor.href).pathname,
        hitPath: hitAnchor instanceof HTMLAnchorElement ? new URL(hitAnchor.href).pathname : null,
        hitTag: hitElement?.tagName ?? null,
        hitClass: hitElement instanceof HTMLElement ? hitElement.className : null,
        x,
        y,
        viewportWidth: innerWidth,
      };
    }, locale);
    assert.equal(hit.viewportWidth, 375);
    assert.equal(hit.href, expectedPath);
    assert.equal(
      hit.hitPath,
      expectedPath,
      `${locale} link center must hit its actual anchor (${JSON.stringify(hit)})`,
    );
    await page.mouse.click(hit.x, hit.y);
    await page.waitForFunction((path) => location.pathname === path, {}, expectedPath);
    assert.equal(new URL(page.url()).pathname, expectedPath);
  }
});

await test('HE dynamic copy aria-labels, mutation translations, and copied command payloads', async (t) => {
  const { page, origin } = await startHarness(t);
  const checkedPages = ['/guides/s4-product.html', '/guides/s4b-legacy.html'];
  for (const path of checkedPages) await assertExampleNames(page, origin, path);
  for (const path of checkedPages) await assertCopyState(page, origin + '/he', path);
  process.stdout.write(
    JSON.stringify({ checkedExamplePages: checkedPages.map((path) => '/he' + path) }, null, 2) +
      '\n',
  );
});
await test('all seven HE presentation speaker notes translate every dynamic field', async (t) => {
  const { page, origin } = await startHarness(t);
  const fieldIds = [
    'speaker-title',
    'speaker-context',
    'speaker-thesis',
    'speaker-copy',
    'speaker-boundary',
    'speaker-transition',
  ];
  const expectedNotes: string[][] = [];
  for (let slide = 1; slide <= 7; slide++) {
    await page.goto(`${origin}${SDD_PRESENTATION}#slide-${slide}`, { waitUntil: 'networkidle0' });
    await page.locator('#speaker-toggle').click();
    await page.waitForFunction(
      (ids) =>
        ids.every((id) => {
          const value = document.getElementById(id)?.textContent.trim() ?? '';
          return /[\u0590-\u05ff]/u.test(value) && !/[А-Яа-яЁё]/u.test(value);
        }),
      {},
      fieldIds,
    );
    const values = await page.evaluate(
      (ids) => ids.map((id) => document.getElementById(id)?.textContent.trim() ?? ''),
      fieldIds,
    );
    assert.equal(values.length, 6);
    for (const [index, value] of values.entries()) {
      const field = fieldIds[index] ?? '';
      assert.ok(value.length > 0, `slide ${slide}: ${field} is empty`);
      assert.match(value, /[\u0590-\u05ff]/u, `slide ${slide}: ${field} is not Hebrew`);
      assert.doesNotMatch(value, /[А-Яа-яЁё]/u, `slide ${slide}: ${field} contains Cyrillic`);
    }
    expectedNotes.push(values);
    await page.keyboard.press('Escape');
  }
  assert.equal(expectedNotes.length, 7);
  process.stdout.write(
    JSON.stringify(
      {
        presentation: SDD_PRESENTATION,
        dynamicNotes: expectedNotes.length,
        fieldsPerNote: fieldIds,
      },
      null,
      2,
    ) + '\n',
  );
});

const MIRRORED = 'matrix(-1, 0, 0, 1, 0, 0)';

await test('HE navigation chrome mirrors arrows and keeps the slide counter readable', async (t) => {
  const { page, origin } = await startHarness(t);
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(origin + '/he/guides/p2-git.html', { waitUntil: 'networkidle0' });
  const desktop = await page.evaluate(() => {
    const crumbs = [...document.querySelectorAll('.site-crumbs li')];
    const transform = (selector: string): string | null => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).transform : null;
    };
    return {
      crumbArrow: crumbs[1] ? getComputedStyle(crumbs[1], '::before').content : null,
      previous: transform('.course-route__edge--prev svg'),
      next: transform('.course-route__edge--next svg'),
    };
  });
  assert.equal(desktop.crumbArrow, '"←"', 'breadcrumb separator follows the RTL reading direction');
  assert.equal(desktop.previous, MIRRORED, 'strip previous chevron points right in RTL');
  assert.equal(desktop.next, MIRRORED, 'strip next chevron points left in RTL');

  await page.setViewport({ width: 390, height: 844 });
  await waitForPaint(page);
  const compact = await page.evaluate(() =>
    [...document.querySelectorAll('.course-route__edge svg')].map(
      (node) => getComputedStyle(node).transform,
    ),
  );
  assert.deepEqual(compact, [MIRRORED, MIRRORED], 'mobile strip arrows are mirrored too');

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(origin + '/he/analytics-process-sdd.html', { waitUntil: 'networkidle0' });
  const deck = await page.evaluate(() => {
    const counter = document.getElementById('counter');
    const transform = (selector: string): string | null => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).transform : null;
    };
    return {
      counter: counter?.textContent.trim() ?? null,
      direction: counter ? getComputedStyle(counter).direction : null,
      previous: transform('#previous svg'),
      next: transform('#next svg'),
    };
  });
  assert.equal(deck.counter, '01 / 07', 'slide counter reads left to right');
  assert.equal(deck.direction, 'ltr');
  assert.equal(deck.previous, MIRRORED, 'deck previous chevron points right in RTL');
  assert.equal(deck.next, MIRRORED, 'deck next chevron points left in RTL');
});

await test('HE maps have no route strip, the menu reads right to left and the lesson strip stays Hebrew', async (t) => {
  const { page, origin } = await startHarness(t);
  await page.setViewport({ width: 1440, height: 900 });
  for (const path of ['/he/guides/index.html', '/he/guides/intent.html']) {
    await page.goto(origin + path, { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      document
        .getElementById('course-map')
        ?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    assert.equal(await page.$('.course-route'), null, `${path}: the map has no strip`);
    const order = await page.evaluate(() => {
      const items = [
        ...document.querySelectorAll<HTMLElement>(
          '.site-topbar__identity > :is(.site-home, .site-stages-open, .site-global-link), .language-switch summary',
        ),
      ];
      return {
        direction: getComputedStyle(document.querySelector('.site-topbar') ?? document.body)
          .direction,
        lefts: items.map((item) => Math.round(item.getBoundingClientRect().left)),
        labels: items.map((item) => item.textContent.trim()),
      };
    });
    assert.equal(order.direction, 'rtl', path);
    assert.deepEqual(
      order.labels.map((label) => label.split(/\s+/u)[0]),
      ['מפה', 'שלבים', 'עזרה', 'שפה'],
      `${path}: menu order`,
    );
    assert.ok(
      order.lefts.every((left, index) => index === 0 || left < (order.lefts[index - 1] ?? -1)),
      `${path}: menu items run right to left (${order.lefts.join(', ')})`,
    );
  }
  await page.goto(origin + '/he/guides/i3-plan.html', { waitUntil: 'networkidle0' });
  const labels = await page.evaluate(() => {
    const strip = document.querySelector('.course-route');
    return [
      strip?.querySelector('.course-route__status')?.textContent ?? '',
      strip?.querySelector('.course-route__edge--next')?.getAttribute('aria-label') ?? '',
    ];
  });
  assert.match(labels[0] ?? '', /[\u0590-\u05ff]/u, 'status is Hebrew');
  assert.doesNotMatch(labels.join(' '), /[А-Яа-яЁё]/u, 'no Cyrillic in the Hebrew strip');
  assert.match(labels[1] ?? '', /^(?:קדימה|המשך):/u, 'next arrow label is Hebrew');
});

await test('Confluence export pages link back to the course and keep the language switch compact', async (t) => {
  const { page, origin } = await startHarness(t);
  await page.setViewport({ width: 1440, height: 900 });
  for (const [locale, label] of [
    ['ru', 'К учебному маршруту'],
    ['en', 'Back to the learning path'],
    ['he', 'חזרה למסלול הלימוד'],
  ] as const) {
    const path = `/${locale}/guides/examples/legacy-calculator/confluence-page.html`;
    await page.goto(origin + path, { waitUntil: 'networkidle0' });
    const info = await page.evaluate(() => {
      const back = document.querySelector<HTMLAnchorElement>('.export-back');
      const languageSwitch = document
        .querySelector<HTMLElement>('.export-header .language-switch')
        ?.getBoundingClientRect();
      const header = document.querySelector<HTMLElement>('.export-header')?.getBoundingClientRect();
      return {
        href: back?.getAttribute('href') ?? null,
        resolved: back ? new URL(back.href).pathname : null,
        text: back?.textContent.trim() ?? '',
        visible: back?.checkVisibility() ?? false,
        switchWidth: languageSwitch?.width ?? Infinity,
        headerWidth: header?.width ?? 0,
        cyrillic: /[А-Яа-яЁё]/u.test(back?.textContent ?? ''),
      };
    });
    assert.equal(info.href, '../../index.html', path);
    assert.equal(info.resolved, `/${locale}/guides/index.html`, path);
    assert.ok(info.text.includes(label), `${path}: return label ${info.text}`);
    assert.equal(info.visible, true, `${path}: return link is visible`);
    assert.ok(
      info.switchWidth < info.headerWidth / 2,
      `${path}: language switch is compact (${info.switchWidth}px of ${info.headerWidth}px)`,
    );
    if (locale === 'he') assert.equal(info.cyrillic, false, `${path}: Hebrew return label`);
  }
});
