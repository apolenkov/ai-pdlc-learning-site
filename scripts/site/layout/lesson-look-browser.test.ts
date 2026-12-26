import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

const frame = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 60))),
      ),
  );

type View = Readonly<{ url: string; width: number; height: number }>;
type PopoverView = View & Readonly<{ target: string }>;

const openPage = async (page: Page, view: View): Promise<void> => {
  await page.setViewport({ width: view.width, height: view.height });
  await page.goto(view.url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await frame(page);
};

const filledPrimaryButtons = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.btn--primary')];
    return buttons.filter((button) => {
      const box = button.getBoundingClientRect();
      const style = getComputedStyle(button);
      return (
        box.width > 0 &&
        box.height > 0 &&
        style.visibility !== 'hidden' &&
        style.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
        style.backgroundColor !== 'transparent'
      );
    }).length;
  });

const tocState = (page: Page) =>
  page.evaluate(() => {
    const toc = document.getElementById('step-toc');
    if (!toc) throw new Error('the contents are missing');
    const current = toc.querySelector<HTMLAnchorElement>('a[aria-current="location"]');
    const box = toc.getBoundingClientRect();
    const currentBox = current?.getBoundingClientRect();
    return {
      tag: toc.tagName,
      open: toc.matches(':popover-open'),
      display: getComputedStyle(toc).display,
      hasPopover: toc.hasAttribute('popover'),
      width: box.width,
      top: box.top,
      bottom: box.bottom,
      visibleInViewport: box.top >= 0 && box.bottom <= innerHeight,
      currentHref: current?.getAttribute('href') ?? '',
      currentVisible:
        currentBox !== undefined &&
        currentBox.top >= box.top - 1 &&
        currentBox.bottom <= box.bottom + 1,
      lastIsTime: toc.lastElementChild?.classList.contains('step-toc__time') ?? false,
      timeText: toc.querySelector('.step-toc__time')?.textContent ?? '',
      links: [...toc.querySelectorAll('ol a')].map((link) => link.getAttribute('href')),
      scrollTop: toc.scrollTop,
      scrollHeight: toc.scrollHeight,
      clientHeight: toc.clientHeight,
    };
  });

type TocState = Awaited<ReturnType<typeof tocState>>;
type PopoverState = Readonly<{
  before: TocState;
  opened: TocState;
  closed: TocState;
  focus: string;
  primary: number;
}>;

const openPopoverByButton = async (page: Page, view: PopoverView): Promise<PopoverState> => {
  await openPage(page, view);
  await page.evaluate((target: string) => {
    document.querySelector(target)?.scrollIntoView({ block: 'start' });
  }, view.target);
  await frame(page);
  const before = await tocState(page);
  const primary = await filledPrimaryButtons(page);
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'toc-test-button';
    button.setAttribute('popovertarget', 'step-toc');
    button.textContent = 'Contents';
    button.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:99999;min-height:44px';
    document.body.append(button);
    button.focus();
  });
  await page.click('#toc-test-button');
  await frame(page);
  const opened = await tocState(page);
  await page.keyboard.press('Escape');
  await frame(page);
  const closed = await tocState(page);
  const focus = await page.evaluate(() => document.activeElement?.id ?? '');
  return { before, opened, closed, focus, primary };
};

const scrollThroughContents = async (page: Page, initial: TocState): Promise<TocState> => {
  let stickyTop: number | undefined;
  let last = initial;
  for (const target of initial.links) {
    const label = target ?? '';
    await page.evaluate((selector: string) => {
      document.querySelector(selector)?.scrollIntoView({ block: 'start' });
    }, label);
    await frame(page);
    last = await tocState(page);
    assert.equal(last.currentHref, target, `${label} is marked as the current section`);
    assert.equal(last.currentVisible, true, `${label} stays visible in the contents`);
    assert.equal(last.visibleInViewport, true, `${label}: the contents stay on screen`);
    stickyTop ??= last.top;
    assert.ok(Math.abs(last.top - stickyTop) <= 1, `${label}: the contents stay in place`);
  }
  return last;
};

await test('the lesson look keeps one primary action and a sticky contents column through every step', async (t: TestContext) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-look-');
  const s1 = `${origin}/ru/guides/s1-git.html`;
  const p2 = `${origin}/ru/guides/p2-git.html`;
  await openPage(page, { url: s1, width: 1280, height: 900 });
  assert.equal(Math.round((await tocState(page)).width), 232);
  await openPage(page, { url: s1, width: 1440, height: 900 });

  assert.equal(await filledPrimaryButtons(page), 1, 'one filled primary button on the screen');
  const hero = await page.evaluate(() => {
    const title = document.querySelector('h1');
    const goal = document.querySelector('.hero .proof');
    const primary = document.querySelector('.hero-actions .btn--primary');
    const prepare = document.querySelector('.hero-actions a[href="#what-to-prepare"]');
    if (!title || !goal || !primary || !prepare) throw new Error('hero is incomplete');
    return {
      title: title.textContent,
      goal: goal.textContent,
      primary: primary.textContent,
      primaryHref: primary.getAttribute('href') ?? '',
      prepare: prepare.textContent,
    };
  });
  assert.ok(hero.title.length > 0);
  assert.match(hero.goal, /./u);
  assert.match(hero.primary, /Начать с шага 1/u);
  assert.equal(hero.primaryHref, '#work-steps');
  assert.match(hero.prepare, /Что подготовить/u);

  const desktop = await tocState(page);
  assert.equal(desktop.tag, 'NAV');
  assert.equal(desktop.hasPopover, true);
  assert.equal(desktop.display, 'block');
  assert.equal(Math.round(desktop.width), 232);
  // The films are off the pages, so the contents end without a line of video minutes.
  assert.equal(desktop.lastIsTime, false);
  assert.equal(desktop.timeText, '');
  assert.ok(desktop.links.includes('#lesson-check'));
  const lastSection = await scrollThroughContents(page, desktop);
  assert.equal(lastSection.currentHref, '#lesson-check');
  assert.equal(await filledPrimaryButtons(page), 1, 'still one filled primary button');

  await openPage(page, { url: p2, width: 1440, height: 600 });
  const longContents = await tocState(page);
  assert.equal(longContents.links.length, 15, 'every step and the self-check are listed');
  assert.ok(
    longContents.scrollHeight > longContents.clientHeight,
    'a long contents list scrolls inside its own box',
  );
  const longLast = await scrollThroughContents(page, longContents);
  assert.equal(longLast.currentHref, '#lesson-check');
  assert.ok(longLast.scrollTop > 0, 'the contents list follows the current item down');
});

await test('the contents popover opens on narrow screens, keeps the current item in view and closes cleanly', async (t: TestContext) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-look-popover-');
  const s1 = `${origin}/ru/guides/s1-git.html`;
  const p2 = `${origin}/ru/guides/p2-git.html`;
  const popoverViews: readonly (readonly [string, PopoverView])[] = [
    ['1279', { url: p2, width: 1279, height: 768, target: '#step-10' }],
    ['1024', { url: p2, width: 1024, height: 768, target: '#step-10' }],
    ['390', { url: p2, width: 390, height: 844, target: '#step-10' }],
  ];
  for (const [name, view] of popoverViews) {
    const state = await openPopoverByButton(page, view);
    assert.equal(state.before.display, 'none', `${name}: contents are hidden before opening`);
    assert.equal(state.before.currentHref, view.target);
    assert.equal(state.opened.open, true, `${name}: the strip button opens the popover`);
    assert.equal(state.opened.display, 'block', `${name}: the popover is visible`);
    assert.equal(state.opened.visibleInViewport, true, `${name}: the popover fits the viewport`);
    assert.equal(state.opened.currentHref, view.target);
    assert.equal(state.opened.currentVisible, true, `${name}: the current item is visible`);
    assert.equal(state.closed.open, false, `${name}: Escape closes the popover`);
    assert.equal(state.focus, 'toc-test-button', `${name}: Escape returns focus to the button`);
    assert.equal(state.primary, 1, `${name}: one filled primary button on the screen`);
  }

  await openPage(page, { url: p2, width: 390, height: 844 });
  await page.evaluate(() => document.getElementById('step-toc')?.showPopover());
  await frame(page);
  await page.click('#step-toc a[href="#step-04"]');
  await frame(page);
  const chosen = await tocState(page);
  assert.equal(chosen.open, false, 'choosing a step closes the contents');
  assert.equal(await page.evaluate(() => location.hash), '#step-04');

  await openPage(page, { url: s1, width: 390, height: 844 });
  const firstScreen = await page.evaluate(() => {
    const title = document.querySelector('h1')?.getBoundingClientRect();
    const goal = document.querySelector('.hero .proof')?.getBoundingClientRect();
    const primary = document.querySelector('.hero-actions .btn--primary')?.getBoundingClientRect();
    const prepare = document
      .querySelector('.hero-actions a[href="#what-to-prepare"]')
      ?.getBoundingClientRect();
    if (!title || !goal || !primary || !prepare) throw new Error('hero is incomplete');
    return {
      bottom: Math.max(title.bottom, goal.bottom, primary.bottom, prepare.bottom),
      sideBySide: prepare.left >= primary.right && Math.abs(prepare.top - primary.top) < 8,
    };
  });
  assert.ok(firstScreen.bottom <= 844, 'the heading, goal and actions fit the phone first screen');
  assert.equal(firstScreen.sideBySide, true, 'the preparation link sits beside the primary button');

  await openPage(page, { url: `${origin}/he/guides/s1-git.html`, width: 390, height: 844 });
  const hebrew = await page.evaluate(() => {
    const toc = document.getElementById('step-toc');
    if (!toc) throw new Error('the contents are missing');
    return {
      title: toc.querySelector('h2')?.textContent ?? '',
      links: [...toc.querySelectorAll('ol a')].map((link) => link.textContent.trim()),
      headings: [...document.querySelectorAll('#work-steps .step-copy > h3')].map((heading) =>
        heading.textContent.trim(),
      ),
      selfCheck: [...toc.querySelectorAll('ol a')].at(-1)?.textContent ?? '',
    };
  });
  assert.equal(hebrew.title, 'תוכן העניינים');
  assert.equal(hebrew.selfCheck, 'בדיקה עצמית');
  assert.deepEqual(
    hebrew.links.slice(0, -1),
    hebrew.headings,
    'each contents label is the full step title',
  );
  for (const label of hebrew.links) assert.match(label, /[\u0590-\u05ff]/u);
});

const checkCloseEdges = async (page: Page, where: string): Promise<void> => {
  for (const edge of ['bottom', 'top', 'left', 'right']) {
    await page.evaluate(() => document.getElementById('step-toc')?.showPopover());
    await frame(page);
    const point = await page.$eval(
      '.step-toc__close',
      (button, side) => {
        const box = button.getBoundingClientRect();
        const x = (box.left + box.right) / 2;
        const y = (box.top + box.bottom) / 2;
        if (side === 'bottom') return { x, y: box.bottom - 2 };
        if (side === 'top') return { x, y: box.top + 2 };
        if (side === 'left') return { x: box.left + 2, y };
        return { x: box.right - 2, y };
      },
      edge,
    );
    await page.mouse.click(point.x, point.y);
    await frame(page);
    assert.equal((await tocState(page)).open, false, `${where}: ${edge} closes the contents`);
    assert.equal(await page.evaluate(() => location.hash), '', `${where}: ${edge} chose a step`);
  }
};

await test('the edges of the close button close the contents without navigating', async (t: TestContext) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-look-close-');
  for (const locale of ['ru', 'en', 'he']) {
    for (const [width, scale] of [
      [360, '100%'],
      [360, '160%'],
      [768, '100%'],
    ] as const) {
      const where = `${locale} at ${width}px, ${scale}`;
      await openPage(page, { url: `${origin}/${locale}/guides/p2-git.html`, width, height: 800 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, scale);
      await checkCloseEdges(page, where);
      await page.evaluate(() => document.getElementById('step-toc')?.showPopover());
      await frame(page);
      const heights = await page.$$eval('.step-toc a', (links) =>
        links.map((link) => link.getBoundingClientRect().height),
      );
      assert.ok(
        heights.length > 0 && Math.min(...heights) >= 44,
        `${where}: targets ${heights.join(', ')}`,
      );
    }
  }
});

await test('contents that fit their column do not scroll', async (t: TestContext) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-look-fit-');
  await openPage(page, { url: `${origin}/ru/guides/s1-git.html`, width: 1440, height: 900 });
  const { scrollHeight, clientHeight } = await tocState(page);
  assert.equal(scrollHeight, clientHeight, 'the last link adds no scroll below itself');
});

await test('"What to prepare" opens its own fold and brings it below the menu', async (t: TestContext) => {
  const { origin, page } = await openBuiltSitePage(t, 'lesson-look-prepare-');
  await openPage(page, { url: `${origin}/ru/guides/s1-git.html`, width: 390, height: 844 });
  await page.click('.hero-actions a[href="#what-to-prepare"]');
  await frame(page);
  const { isOpen, top, menuBottom } = await page.evaluate(() => {
    const fold = document.querySelector<HTMLDetailsElement>('#what-to-prepare');
    const menu = document.querySelector('.site-topbar');
    if (!fold || !menu) throw new Error('the preparation fold or the menu is missing');
    return {
      isOpen: fold.checkVisibility() && fold.open,
      top: fold.getBoundingClientRect().top,
      menuBottom: menu.getBoundingClientRect().bottom,
    };
  });
  assert.ok(isOpen, 'the preparation list is visible without another click');
  assert.ok(top >= menuBottom && top < 844 / 2, `the fold starts at ${top} px`);
});

await test('the calculator page keeps its heading above the description inside the page margins', async (t: TestContext) => {
  const { origin, page } = await openBuiltSitePage(t, 'calculator-look-');
  for (const width of [390, 1440]) {
    await openPage(page, {
      url: `${origin}/ru/examples/credit-calculator.html`,
      width,
      height: 900,
    });
    const { title, text } = await page.evaluate(() => {
      const box = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`${selector} is missing`);
        const { left, top } = element.getBoundingClientRect();
        return { left, top };
      };
      return { title: box('.calculator-hero h1'), text: box('.calculator-hero h1 ~ p') };
    });
    assert.ok(title.top < text.top, `${width}px: the heading comes first`);
    assert.ok(
      title.left >= 16 && title.left < width / 4,
      `${width}px: the heading starts at ${title.left} px`,
    );
  }
});

await test('the contents close button stays in reach at the end of the list', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'contents-scroll-');
  for (const locale of ['ru', 'he']) {
    await openPage(page, {
      url: `${origin}/${locale}/guides/p2-git.html`,
      width: 360,
      height: 600,
    });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '160%';
      document.getElementById('step-toc')?.showPopover();
    });
    await frame(page);
    const result = await page.$eval('.step-toc__close', (button) => {
      const panel = button.parentElement;
      if (!panel) throw new Error('Missing contents');
      const start = button.getBoundingClientRect().top;
      panel.scrollTop = panel.scrollHeight;
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return { start, end: box.top, reachable: button.contains(hit), scrolled: panel.scrollTop };
    });
    assert.ok(result.scrolled > 0);
    assert.equal(result.end, result.start);
    assert.ok(result.reachable);
  }
});

function splitBranches(tree: Element): string[] {
  const range = document.createRange();
  const broken: string[] = [];
  const nodes = Array.from(tree.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE);
  let count = 0;
  for (const node of nodes) {
    const names = (node.textContent ?? '').matchAll(/^(?:[ │]*[├└]── )?[\w./-]+/gmu);
    Array.from(names).forEach((match) => {
      count += 1;
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      if (range.getClientRects().length !== 1) broken.push(match[0]);
    });
  }
  if (count !== tree.textContent.split('\n').length) broken.push('Missing branch');
  return broken;
}

await test('repository trees keep each branch on one line on a phone', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'repository-tree-');
  await page.setViewport({ width: 360, height: 800 });
  for (const locale of ['ru', 'en', 'he']) {
    await page.goto(`${origin}/${locale}/guides/s4b-legacy.html`);
    await page.evaluate(async () => {
      document.documentElement.style.fontSize = '160%';
      await document.fonts.ready;
    });
    const blocks = await page.$$('.legacy-repo-tree code');
    assert.equal(blocks.length, 2, locale);
    for (const tree of blocks) {
      assert.deepEqual(await tree.evaluate(splitBranches), [], locale);
      const readable = await tree.evaluate((code) => {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        return {
          copied: selection?.toString() === code.textContent,
          scrollable:
            code.scrollWidth > code.clientWidth && getComputedStyle(code).overflowX === 'auto',
        };
      });
      assert.deepEqual(readable, { copied: true, scrollable: true }, locale);
    }
    const widths = await page.$$eval('.legacy-repo-tree', (trees) =>
      trees.map((tree) => tree.scrollWidth - tree.clientWidth),
    );
    assert.ok(widths.length > 0 && Math.max(...widths) <= 0, `${locale}: ${widths.join(', ')}`);
  }
});
