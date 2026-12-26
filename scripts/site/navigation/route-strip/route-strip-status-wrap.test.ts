import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import {
  applyTextScale,
  installPhoneText,
  setPhoneWidth,
} from '../../layout/phone/phone-text-probe.ts';
import { openBuiltSitePage, waitForPaint } from '../../pages/browser-test-support.ts';
import { COURSE_STAGES } from '../course-map/course-stages.ts';

type Page = Awaited<ReturnType<typeof openBuiltSitePage>>['page'];
const lesson = '/en/guides/s1-git.html';

const openLesson = async (
  page: Page,
  origin: string,
  path: string,
  width: number,
  height: number,
): Promise<void> => {
  await page.setViewport({ width, height });
  await page.goto(origin + path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await waitForPaint(page);
};

const longestLessonPerLocale = async (output: string): Promise<Record<string, string>> => {
  const files = (await readdir(output, { recursive: true })).filter((name) =>
    name.endsWith('.html'),
  );
  const longest: Record<string, { file: string; length: number }> = {};
  for (const file of files) {
    if (!/^(en|ru|he)\/guides\/.+\.html$/u.test(file)) continue;
    const html = await readFile(join(output, file), 'utf8');
    const title = /<strong title="([^"]*)">/u.exec(html)?.[1] ?? '';
    const locale = file.split('/')[0] ?? '';
    if (!longest[locale] || title.length > longest[locale].length)
      longest[locale] = { file, length: title.length };
  }
  return Object.fromEntries(Object.entries(longest).map(([locale, { file }]) => [locale, file]));
};

const statusLines = (page: Page) =>
  page.evaluate(() => {
    const status = document.querySelector('.course-route__status');
    if (!(status instanceof HTMLElement) || !status.checkVisibility()) return null;
    const count = (element: Element): number => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    };
    const strong = status.querySelector('strong');
    const completed = status.querySelector('.course-route__completed');
    if (!strong || !completed) return null;
    return {
      strong: count(strong),
      completed: count(completed),
      text: status.textContent ?? '',
      clipped: strong.scrollWidth > strong.clientWidth + 1,
    };
  });

const expectedCompletion: Readonly<Record<string, RegExp>> = {
  en: /\d+ of \d+ completed$/u,
  ru: /\d+ из \d+ пройдено$/u,
  he: /\d+ מתוך \d+ הושלמו$/u,
};

const languageWord: Readonly<Record<string, string>> = {
  en: 'Language',
  ru: 'Язык',
  he: 'שפה',
};

const accessibleNames = async (page: Page): Promise<readonly string[]> => {
  const client = await page.createCDPSession();
  await client.send('Accessibility.enable');
  const tree = await client.send('Accessibility.getFullAXTree');
  const nodes = tree.nodes as readonly {
    role?: { value?: string };
    name?: { value?: string };
  }[];
  await client.detach();
  return nodes.flatMap((node) =>
    node.role?.value === 'DisclosureTriangle' ? [node.name?.value ?? ''] : [],
  );
};

const checkGeometry = async (page: Page, origin: string): Promise<void> => {
  // Below 1024 px the header is the menu, its 16 px gap to the strip and the strip (56 + 16 + 48);
  // from 1024 px both bars stick and stack (64 + 48).
  for (const [width, height, expected] of [
    [390, 844, 120],
    [1440, 900, 112],
  ] as const) {
    await openLesson(page, origin, lesson, width, height);
    const geometry = await page.evaluate(() => {
      const nav = document.querySelector('.site-topbar');
      const strip = document.querySelector('.course-route');
      if (!(nav instanceof HTMLElement) || !(strip instanceof HTMLElement))
        throw new Error('missing header');
      return {
        headerBottom: Math.round(strip.getBoundingClientRect().bottom),
        navPosition: getComputedStyle(nav).position,
        stripHeight: Math.round(strip.getBoundingClientRect().height),
        headerVariable: getComputedStyle(document.documentElement).getPropertyValue(
          '--course-header-height',
        ),
        scrollPadding: Math.round(
          Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
        ),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.equal(geometry.headerBottom, expected, `${width}px header bottom`);
    assert.ok(geometry.stripHeight <= 64, `${width}px strip height ${geometry.stripHeight}`);
    assert.equal(geometry.overflow, 0);
    assert.equal(geometry.navPosition, width >= 1024 ? 'sticky' : 'relative');
    assert.equal(geometry.headerVariable.trim(), `${expected}px`);
    assert.equal(geometry.scrollPadding, expected + 24);
    await page.evaluate(() => {
      scrollTo(0, 600);
    });
    await waitForPaint(page);
    const sticky = await page.evaluate(() => {
      const nav = document.querySelector('.site-topbar');
      const strip = document.querySelector('.course-route');
      if (!(nav instanceof HTMLElement) || !(strip instanceof HTMLElement))
        throw new Error('missing header');
      return {
        navTop: Math.round(nav.getBoundingClientRect().top),
        navBottom: Math.round(nav.getBoundingClientRect().bottom),
        stripTop: Math.round(strip.getBoundingClientRect().top),
        stripBottom: Math.round(strip.getBoundingClientRect().bottom),
      };
    });
    if (width >= 1024) {
      assert.equal(sticky.navTop, 0);
      assert.equal(sticky.stripTop, 64);
      assert.ok(sticky.stripBottom <= 112);
    } else {
      assert.ok(sticky.navBottom <= 0, 'the menu scrolls away below 1024');
      assert.equal(sticky.stripTop, 0);
    }
  }
};

const checkStatus = async (page: Page, origin: string, output: string): Promise<void> => {
  const longest = await longestLessonPerLocale(output);
  for (const locale of ['en', 'ru', 'he'] as const) {
    const file = longest[locale];
    assert.ok(file, `${locale}: longest lesson`);
    await openLesson(page, origin, `/${file}`, 1440, 900);
    const lines = await statusLines(page);
    assert.ok(lines, `${locale}: visible status`);
    assert.ok(lines.strong <= 1, `${locale}: title line`);
    assert.ok(lines.completed <= 1, `${locale}: completion line`);
    assert.equal(lines.strong + lines.completed, 2, `${locale}: status lines`);
    const completion = expectedCompletion[locale];
    assert.ok(completion, `${locale}: completion pattern`);
    assert.match(lines.text, completion, `${locale}: completion text`);
    assert.equal(lines.clipped, false, `${locale}: title is not clipped`);
  }
};

const focusReport = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return null;
    const rect = active.getBoundingClientRect();
    const bars = [...document.querySelectorAll<HTMLElement>('.site-topbar, .course-route')];
    const cover = Math.max(
      0,
      ...bars
        .filter(
          (bar) => bar.getBoundingClientRect().top >= -1 && bar.getBoundingClientRect().top <= 200,
        )
        .map((bar) => bar.getBoundingClientRect().bottom),
    );
    const style = getComputedStyle(active);
    return {
      inChrome: active.closest('.site-topbar, .course-route, .skip-link') !== null,
      visible: active.checkVisibility(),
      top: rect.top,
      bottom: rect.bottom,
      cover,
      outlineWidth: Number.parseFloat(style.outlineWidth),
      outlineStyle: style.outlineStyle,
    };
  });

const checkTab = async (page: Page, origin: string): Promise<void> => {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ] as const) {
    await openLesson(page, origin, lesson, width, height);
    await page.evaluate(() => {
      scrollTo(0, 600);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    let sawContent = false;
    for (let step = 0; step < 48; step += 1) {
      await page.keyboard.press('Tab');
      const focus = await focusReport(page);
      assert.ok(focus, `${width}px step ${step}: focused element`);
      assert.equal(focus.visible, true, `${width}px step ${step}: visible focus`);
      assert.ok(
        focus.outlineStyle !== 'none' && focus.outlineWidth >= 2,
        `${width}px step ${step}: visible outline`,
      );
      if (!focus.inChrome) {
        sawContent = true;
        assert.ok(focus.top >= focus.cover - 1, `${width}px step ${step}: focus below header`);
        assert.ok(focus.bottom > focus.cover, `${width}px step ${step}: focus on screen`);
      }
    }
    assert.ok(sawContent, `${width}px: Tab reaches page content`);
  }
};

const checkLargeText = async (page: Page, origin: string): Promise<void> => {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ] as const) {
    await openLesson(page, origin, lesson, width, height);
    for (const percent of [160, 200] as const) {
      await applyTextScale(page, 'root', percent);
      const state = await page.evaluate(() => {
        const bars = [...document.querySelectorAll<HTMLElement>('.site-topbar, .course-route')];
        scrollTo(0, 800);
        const cover = Math.max(
          0,
          ...bars
            .filter((bar) => {
              const rect = bar.getBoundingClientRect();
              return rect.top >= -1 && rect.top <= 200 && rect.bottom > 0;
            })
            .map((bar) => bar.getBoundingClientRect().bottom),
        );
        const nav = document.querySelector('.site-topbar');
        return {
          cover,
          height: innerHeight,
          overflow: document.documentElement.scrollWidth - innerWidth,
          navPosition: nav instanceof HTMLElement ? getComputedStyle(nav).position : 'missing',
        };
      });
      assert.ok(
        state.cover <= state.height / 3,
        `${width}px ${percent}%: header covers ${state.cover}px of ${state.height}px`,
      );
      assert.ok(state.overflow <= 1, `${width}px ${percent}%: no horizontal overflow`);
      if (width >= 1024)
        assert.equal(state.navPosition, 'relative', `${width}px ${percent}%: menu scrolls away`);
    }
    await applyTextScale(page, 'root', 100);
  }
};

const checkPhoneControls = async (page: Page, origin: string): Promise<void> => {
  await setPhoneWidth(page, 390);
  for (const locale of ['en', 'ru', 'he'] as const) {
    await page.goto(`${origin}/${locale}/guides/s1-git.html`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const controls = await page.evaluate(() => {
      const elements = [
        document.querySelector('.site-home'),
        document.querySelector('.site-nav-more'),
        document.querySelector('.language-switch summary'),
        ...document.querySelectorAll('.course-route__edge'),
        document.querySelector('.course-route__toc'),
      ].filter(
        (element): element is HTMLElement =>
          element instanceof HTMLElement && element.checkVisibility(),
      );
      return elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          name: element.className || element.textContent?.trim() || '',
          width: rect.width,
          height: rect.height,
        };
      });
    });
    assert.ok(controls.length >= 5, `${locale}: controls present`);
    for (const control of controls)
      assert.ok(
        control.width >= 44 && control.height >= 44,
        `${locale}: ${control.name} ${control.width}x${control.height}`,
      );
    const word = languageWord[locale];
    assert.ok(word, `${locale}: language word`);
    const summary = await page.evaluate(() => {
      const element = document.querySelector('.language-switch summary');
      if (!(element instanceof HTMLElement)) throw new Error('missing language summary');
      return {
        code: getComputedStyle(element, '::before').content,
        domText: element.textContent ?? '',
      };
    });
    assert.match(summary.code, new RegExp(`"${locale.toUpperCase()}"`, 'u'), locale);
    assert.ok(summary.domText.includes(word), `${locale}: word stays in the name`);
    const names = await accessibleNames(page);
    assert.ok(
      names.some((name) => name.includes(word)),
      `${locale}: accessible name has the language word`,
    );
  }
};

const checkEscapeAndNoScript = async (page: Page, origin: string): Promise<void> => {
  await setPhoneWidth(page, 390);
  await page.goto(origin + lesson, { waitUntil: 'load' });
  await page.focus('.site-nav-more');
  await page.keyboard.press('Enter');
  assert.equal(
    await page.$eval('.site-topbar', (nav) => nav.getAttribute('data-expanded')),
    'true',
  );
  assert.equal(
    await page.$eval('.site-global-link', (link) => link.checkVisibility()),
    true,
    'open Menu shows the links',
  );
  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement?.classList.contains('site-global-link')),
    true,
    'Tab goes from Menu into the links it opened',
  );
  await page.keyboard.press('Escape');
  assert.deepEqual(
    await page.$eval('.site-topbar', (nav) => ({
      expanded: nav.getAttribute('data-expanded'),
      focused: document.activeElement === nav.querySelector('.site-nav-more'),
    })),
    { expanded: 'false', focused: true },
  );
  await page.focus('.language-switch summary');
  await page.keyboard.press('Enter');
  assert.equal(await page.$eval('.language-switch', (menu) => menu.hasAttribute('open')), true);
  await page.keyboard.press('Escape');
  assert.deepEqual(
    await page.$eval('.language-switch', (menu) => ({
      open: menu.hasAttribute('open'),
      focused: document.activeElement === menu.querySelector('summary'),
    })),
    { open: false, focused: true },
  );
  await page.setJavaScriptEnabled(false);
  await page.goto(origin + lesson, { waitUntil: 'load' });
  const visible = await page.$$eval('.site-global-link, .site-stages a', (links) =>
    links.map((link) => ({
      shown: getComputedStyle(link).display !== 'none' && link.getBoundingClientRect().height > 0,
    })),
  );
  // Reference, the preparation and both parts of every stage.
  assert.equal(visible.length, 2 + COURSE_STAGES.length * 2);
  assert.ok(
    visible.every((link) => link.shown),
    'links are shown without script',
  );
  await page.setJavaScriptEnabled(true);
};

const checkContentsAndMap = async (page: Page, origin: string): Promise<void> => {
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(origin + lesson, { waitUntil: 'load' });
  assert.equal(
    await page.$eval('.course-route__toc', (button) => button.getAttribute('popovertarget')),
    'step-toc',
  );
  assert.ok((await page.$('#step-toc')) !== null);
  await page.goto(`${origin}/en/guides/p4-metarepository.html`, { waitUntil: 'load' });
  await page.waitForSelector('.course-route');
  await page.waitForSelector('.course-route__toc');
  assert.ok((await page.$('#step-toc')) !== null);
  for (const map of [
    '/en/guides/preparation.html',
    '/en/guides/index.html',
    '/en/guides/intent.html',
  ]) {
    await page.goto(origin + map, { waitUntil: 'load' });
    assert.equal(await page.$('.course-route'), null, `${map}: no strip`);
  }
  const checks = LESSON_CHECKS['0'] ?? [];
  const progress = JSON.stringify({ version: 1, marks: { '0': checks } });
  await page.goto(origin + '/en/guides/preparation.html', { waitUntil: 'load' });
  await page.evaluate(
    ([key, value]) => {
      if (key !== undefined && value !== undefined) localStorage.setItem(key, value);
    },
    [PROGRESS_KEY, progress],
  );
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() =>
    document.querySelector('#course-map [data-route-id="0"]')?.hasAttribute('data-passed'),
  );
  const passed = await page.evaluate(() => {
    const row = document.querySelector('#course-map [data-route-id="0"]');
    const link = row?.querySelector('a');
    const other = document.querySelector('#course-map [data-route-id="0a"]');
    return {
      passed: row?.hasAttribute('data-passed') === true,
      label: link?.getAttribute('aria-label') ?? '',
      other: other?.hasAttribute('data-passed') === true,
    };
  });
  assert.deepEqual(passed, {
    passed: true,
    label: 'Why change the process and how analysis works — passed',
    other: false,
  });
  await page.evaluate((key) => {
    if (key !== undefined) {
      localStorage.removeItem(key);
      window.dispatchEvent(new Event('course-route:update'));
    }
  }, PROGRESS_KEY);
  await page.waitForFunction(
    () => !document.querySelector('#course-map [data-route-id="0"]')?.hasAttribute('data-passed'),
  );
  assert.equal(
    await page.$eval('#course-map [data-route-id="0"] a', (link) =>
      link.getAttribute('aria-label'),
    ),
    null,
  );
};

await test('built course: header, strip, keyboard and map behave in a browser', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'route-strip-status-wrap-');
  await installPhoneText(page);
  await t.test('header and strip stay within their limits at 390 and 1440 px', () =>
    checkGeometry(page, origin),
  );
  await t.test('the status has at most two lines on the longest step in all three languages', () =>
    checkStatus(page, origin, output),
  );
  await t.test('Tab keeps every focus visible and clear of the sticky header', () =>
    checkTab(page, origin),
  );
  await t.test('enlarged text at 160 % and 200 % leaves the screen visible', () =>
    checkLargeText(page, origin),
  );
  await t.test('phone controls meet the 44 px target and the language code keeps its word', () =>
    checkPhoneControls(page, origin),
  );
  await t.test(
    'Escape closes Menu and Language and returns focus; links stay visible without script',
    () => checkEscapeAndNoScript(page, origin),
  );
  await t.test(
    'Contents exists with a list and is absent without one; maps have no strip and show passed rows',
    () => checkContentsAndMap(page, origin),
  );
});
