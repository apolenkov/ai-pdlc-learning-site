import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';

import type { Browser, Page } from 'puppeteer-core';

import { buildLearningSite } from '../build/build-learning-pages.ts';
import { launchTestBrowser, startSiteServer } from './browser-test-support.ts';

let siteDir = '';
let baseOrigin = '';
let server: Server;
let browser: Browser;

before(async () => {
  siteDir = await mkdtemp(join(tmpdir(), 'ai-pdlc-site-browser-'));
  await buildLearningSite(siteDir);
  const started = await startSiteServer(siteDir, '/ai-pdlc-learning-site');
  server = started.server;
  baseOrigin = `${started.origin}/ai-pdlc-learning-site`;
  browser = await launchTestBrowser();
});

after(async () => {
  await browser?.close();
  if (server)
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  if (siteDir) await rm(siteDir, { recursive: true, force: true });
});

const newMobilePage = async (): Promise<Page> => {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  return page;
};

const measureCollapsedPreview = async (page: Page) =>
  page.evaluate(() => {
    const element = document.querySelector<HTMLElement>('.example-preview');
    if (!element) throw new Error('no example preview on the page');
    const details = element
      .closest('.step-example')
      ?.querySelector<HTMLDetailsElement>('.example-details');
    const summary = details?.querySelector<HTMLElement>('summary');
    const style = getComputedStyle(element);
    const lineHeight = Number.parseFloat(style.lineHeight);
    const paddingTop = Number.parseFloat(style.paddingTop);
    const paddingBottom = Number.parseFloat(style.paddingBottom);
    const borderTop = Number.parseFloat(style.borderTopWidth);
    const borderBottom = Number.parseFloat(style.borderBottomWidth);
    const box = element.getBoundingClientRect();
    const height = box.height;
    const clamp = style.getPropertyValue('-webkit-line-clamp');
    const maxHeight = style.maxHeight;
    element.style.maxHeight = 'none';
    const clampedHeight = element.getBoundingClientRect().height;
    element.style.maxHeight = maxHeight;
    const visibleBottom = box.bottom - borderBottom;
    const lineRects: { top: number; bottom: number }[] = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      range.selectNodeContents(node);
      for (const rect of range.getClientRects())
        if (rect.width > 0.1 && rect.height > 0.1)
          lineRects.push({ top: rect.top, bottom: rect.bottom });
    }
    const crossing = lineRects
      .filter((rect) => rect.top < visibleBottom - 0.5 && rect.bottom > visibleBottom + 0.5)
      .map((rect) => ({
        top: Number(rect.top.toFixed(1)),
        bottom: Number(rect.bottom.toFixed(1)),
      }));
    return {
      tag: element.tagName,
      paddingTop,
      paddingBottom,
      borderBottom,
      backgroundColor: style.backgroundColor,
      borderBottomColor: style.borderBottomColor,
      backgroundClip: style.backgroundClip,
      ariaHidden: element.getAttribute('aria-hidden'),
      scrollHeight: element.scrollHeight,
      contentHeight: height - borderTop - borderBottom - paddingTop - paddingBottom,
      clampedContentHeight: clampedHeight - borderTop - borderBottom - paddingTop - paddingBottom,
      lineHeight,
      clamp,
      detailsOpen: details?.open,
      summaryText: (summary?.textContent ?? '').trim(),
      summaryVisible: summary?.checkVisibility() ?? false,
      lineRectCount: lineRects.length,
      visibleBottom: Number(visibleBottom.toFixed(1)),
      crossing,
    };
  });

await Promise.all([
  test('landing stages 01 and 02 open the start of their course pages with tappable links', async () => {
    const page = await newMobilePage();
    try {
      const locales = [
        ['ru', '/ru/index.html', '/ru/guides'],
        ['en', '/index.html', '/en/guides'],
        ['he', '/he/index.html', '/he/guides'],
      ] as const;
      for (const [locale, landingPath, guidesPath] of locales) {
        await page.goto(baseOrigin + landingPath, { waitUntil: 'networkidle0' });
        const stages = await page.$$eval('.route-track > li', (items) =>
          items.slice(0, 2).map((item) => {
            const link = item.querySelector<HTMLAnchorElement>('.stage__links a');
            if (!link) throw new Error(`${item.textContent ?? ''}: stages 01 and 02 must be links`);
            const rect = link.getBoundingClientRect();
            const url = new URL(link.href);
            return {
              path: url.pathname,
              hash: url.hash,
              width: rect.width,
              height: rect.height,
            };
          }),
        );
        assert.deepEqual(
          stages.map(({ path }) => path),
          [
            `/ai-pdlc-learning-site${guidesPath}/intent.html`,
            `/ai-pdlc-learning-site${guidesPath}/index.html`,
          ],
          `${locale}: stages link to the course starts`,
        );
        assert.deepEqual(
          stages.map(({ hash }) => hash),
          ['', ''],
          `${locale}: no anchors`,
        );
        for (const [index, stage] of stages.entries()) {
          assert.ok(stage.width >= 44, `${locale} stage ${index + 1}: width ${stage.width}`);
          assert.ok(stage.height >= 32, `${locale} stage ${index + 1}: height ${stage.height}`);
        }

        for (const [index, target] of [
          [1, `/ai-pdlc-learning-site${guidesPath}/intent.html`],
          [2, `/ai-pdlc-learning-site${guidesPath}/index.html`],
        ] as const) {
          await page.goto(baseOrigin + landingPath, { waitUntil: 'networkidle0' });
          const [response] = await Promise.all([
            page.waitForNavigation({ waitUntil: 'load' }),
            page.click(`.route-track > li:nth-child(${index}) .stage__links a`),
          ]);
          assert.equal(response?.status(), 200, `${locale}: stage ${index} responds 200`);
          const landed = new URL(page.url());
          assert.equal(landed.pathname, target, `${locale}: stage ${index} arrives at its page`);
          assert.equal(landed.hash, '', `${locale}: stage ${index} lands at the page start`);
        }
      }
    } finally {
      await page.close();
    }
  }),

  test('mobile breadcrumbs keep the current page name in full without horizontal overflow', async () => {
    const page = await newMobilePage();
    try {
      // The narrowest phone: the title takes two lines in every language.
      await page.setViewport({ width: 320, height: 800, isMobile: true, hasTouch: true });
      for (const locale of ['ru', 'en', 'he']) {
        await page.goto(`${baseOrigin}/${locale}/guides/examples/intent-plan/strong-intent.html`, {
          waitUntil: 'networkidle0',
        });
        await page.waitForFunction(
          () => document.querySelector('.site-crumbs li[aria-current="page"]') !== null,
        );
        const current = await page.evaluate(() => {
          const item = document.querySelector<HTMLElement>('.site-crumbs li[aria-current="page"]');
          if (!item?.previousElementSibling) throw new Error('no breadcrumb before this page');
          const style = getComputedStyle(item);
          const arrow = getComputedStyle(item, '::before');
          const previous = getComputedStyle(item.previousElementSibling);
          const rect = item.getBoundingClientRect();
          return {
            text: (item.textContent ?? '').trim(),
            scrollWidth: item.scrollWidth,
            clientWidth: item.clientWidth,
            textOverflow: style.textOverflow,
            overflow: style.overflow,
            arrowMarginInlineEnd: arrow.marginInlineEnd,
            rowGap: previous.columnGap,
            arrowMarginRight: arrow.marginRight,
            height: rect.height,
            lineHeight: Number.parseFloat(style.lineHeight),
            right: rect.right,
            viewport: innerWidth,
            documentOverflow: document.documentElement.scrollWidth - innerWidth,
          };
        });
        assert.ok(current.text.length > 0, `${locale}: breadcrumb names the current page`);
        assert.notEqual(
          current.textOverflow,
          'ellipsis',
          `${locale}: no ellipsis on the page name`,
        );
        assert.notEqual(current.overflow, 'hidden', `${locale}: the page name is not clipped`);
        assert.ok(
          current.scrollWidth <= current.clientWidth + 1,
          `${locale}: current breadcrumb overflows (${current.scrollWidth} > ${current.clientWidth})`,
        );
        assert.ok(
          current.height >= current.lineHeight * 1.5,
          `${locale}: long current title wraps onto a full second line (${current.height}px)`,
        );
        assert.ok(
          current.right <= current.viewport + 1,
          `${locale}: crumb stays inside the viewport`,
        );
        assert.ok(
          current.documentOverflow <= 1,
          `${locale}: page has horizontal overflow (${current.documentOverflow}px)`,
        );
        assert.equal(
          current.arrowMarginInlineEnd,
          current.rowGap,
          `${locale}: crumb arrow gap uses inline-end and matches the other crumbs`,
        );
        if (locale === 'he')
          assert.equal(
            current.arrowMarginRight,
            '0px',
            `${locale}: crumb arrow gap is not a physical right margin`,
          );
      }
    } finally {
      await page.close();
    }
  }),

  test('collapsed example previews show only complete lines and keep the expand control', async () => {
    const page = await browser.newPage();
    try {
      for (const locale of ['ru', 'en', 'he']) {
        for (const width of [1440, 390]) {
          await page.setViewport({ width, height: 900 });
          await page.goto(`${baseOrigin}/${locale}/guides/a1-architecture.html`, {
            waitUntil: 'networkidle0',
          });
          await page.waitForFunction(() => document.querySelector('.example-preview') !== null);
          const preview = await measureCollapsedPreview(page);
          const context = `${locale} ${width}px`;
          assert.equal(preview.tag, 'PRE', context);
          assert.equal(preview.ariaHidden, 'true', context);
          assert.ok(preview.lineRectCount > 0, `${context}: line rectangles were measured`);
          assert.deepEqual(
            preview.crossing,
            [],
            `${context}: a line of text crosses the visible bottom edge at ${preview.visibleBottom}px`,
          );
          assert.equal(preview.paddingTop, 12, `${context}: top padding stays inside the clamp`);
          assert.equal(
            preview.paddingBottom,
            0,
            `${context}: no bottom padding for glyph overflow`,
          );
          assert.equal(preview.borderBottom, 12, `${context}: bottom frame keeps 12px`);
          // A transparent edge over a border-box background shows the preview's own colour.
          assert.equal(preview.borderBottomColor, 'rgba(0, 0, 0, 0)', context);
          assert.equal(preview.backgroundClip, 'border-box', context);
          assert.notEqual(preview.backgroundColor, 'rgba(0, 0, 0, 0)', context);
          assert.equal(preview.clamp, '10', `${context}: preview clamps to ten lines`);
          assert.equal(preview.detailsOpen, false, `${context}: full text starts collapsed`);
          assert.equal(preview.summaryVisible, true, `${context}: expand summary is visible`);
          assert.ok(preview.summaryText.length > 0, `${context}: expand summary has a label`);
          assert.ok(
            preview.scrollHeight > preview.contentHeight + preview.lineHeight,
            `${context}: preview hides the remaining lines`,
          );
          assert.ok(
            Math.abs(preview.clampedContentHeight - 10 * preview.lineHeight) < 1,
            `${context}: clamped height is ten whole lines of content`,
          );
          assert.ok(
            Math.abs(preview.contentHeight - 10 * preview.lineHeight) < 1,
            `${context}: visible preview ends on a line boundary, not mid-line`,
          );
        }
      }
    } finally {
      await page.close();
    }
  }),
  test('Hebrew landing hero uses straight quotes, names the known tools and indefinite product owners', async () => {
    const page = await newMobilePage();
    try {
      await page.goto(`${baseOrigin}/he/index.html`, { waitUntil: 'networkidle0' });
      const hero = await page.evaluate(() => ({
        text: document.querySelector('.poster')?.textContent ?? '',
        description:
          document.querySelector('meta[property="og:description"]')?.getAttribute('content') ?? '',
      }));
      for (const [name, value] of [
        ['hero', hero.text],
        ['og:description', hero.description],
      ] as const) {
        assert.ok(value.length > 0, `${name}: Hebrew hero copy exists`);
        assert.doesNotMatch(value, /[«»]/u, `${name}: no Russian guillemets`);
        assert.ok(value.includes('Markdown, Git ו-GitLab'), `${name}: names the known tools`);
        assert.ok(value.includes('"כוונה ותוכנית"'), `${name}: straight course quotes`);
        assert.match(value, /לבעלי\s+מוצר/u, `${name}: indefinite product owners`);
        assert.doesNotMatch(value, /לבעלי\s+המוצר/u, `${name}: no definite article`);
      }
    } finally {
      await page.close();
    }
  }),
]);
