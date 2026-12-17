import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';

import puppeteer, { type Browser, type Page } from 'puppeteer-core';

import { buildLearningSite } from './build-learning-pages.ts';
import { findChrome } from './find-chrome.ts';
import { startPreview } from './preview-pages.ts';

let siteDir = '';
let baseOrigin = '';
let server: ReturnType<typeof startPreview>;
let browser: Browser;

before(async () => {
  siteDir = await mkdtemp(join(tmpdir(), 'ai-pdlc-site-browser-'));
  await buildLearningSite(siteDir);
  server = startPreview(siteDir, 0, '/ai-pdlc-learning-site/');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  baseOrigin = `http://127.0.0.1:${address.port}/ai-pdlc-learning-site`;
  browser = await puppeteer.launch({
    executablePath: await findChrome(),
    headless: true,
    args: ['--use-mock-keychain', ...(process.env.CI === 'true' ? ['--no-sandbox'] : [])],
  });
});

after(async () => {
  await browser?.close();
  if (server)
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  if (siteDir) await rm(siteDir, { recursive: true, force: true });
});

const newMobilePage = async (): Promise<Page> => {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  return page;
};

await Promise.all([
  test('landing stages 01 and 02 open the start of their course pages with 44px touch targets', async () => {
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
            const link = item.querySelector<HTMLAnchorElement>('a.route-stage');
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
          assert.ok(stage.height >= 44, `${locale} stage ${index + 1}: height ${stage.height}`);
        }

        for (const [index, target] of [
          [1, `/ai-pdlc-learning-site${guidesPath}/intent.html`],
          [2, `/ai-pdlc-learning-site${guidesPath}/index.html`],
        ] as const) {
          await page.goto(baseOrigin + landingPath, { waitUntil: 'networkidle0' });
          await Promise.all([
            page.waitForNavigation({ waitUntil: 'load' }),
            page.click(`.route-track > li:nth-child(${index}) a.route-stage`),
          ]);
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
      for (const locale of ['ru', 'en', 'he']) {
        await page.goto(`${baseOrigin}/${locale}/guides/examples/intent-plan/strong-intent.html`, {
          waitUntil: 'networkidle0',
        });
        await page.waitForFunction(
          () => document.querySelector('.site-crumbs li[aria-current="page"]') !== null,
        );
        const current = await page.evaluate(() => {
          const item = document.querySelector<HTMLElement>('.site-crumbs li[aria-current="page"]')!;
          const style = getComputedStyle(item);
          const rect = item.getBoundingClientRect();
          return {
            text: (item.textContent ?? '').trim(),
            scrollWidth: item.scrollWidth,
            clientWidth: item.clientWidth,
            textOverflow: style.textOverflow,
            overflow: style.overflow,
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
      }
    } finally {
      await page.close();
    }
  }),

  test('collapsed example previews show only complete lines and keep the expand control', async () => {
    const page = await newMobilePage();
    try {
      for (const locale of ['ru', 'en', 'he']) {
        await page.goto(`${baseOrigin}/${locale}/guides/a1-architecture.html`, {
          waitUntil: 'networkidle0',
        });
        await page.waitForFunction(() => document.querySelector('.example-preview') !== null);
        const preview = await page.evaluate(() => {
          const element = document.querySelector<HTMLElement>('.example-preview')!;
          const details = element
            .closest('.step-example')
            ?.querySelector<HTMLDetailsElement>('.example-details');
          const summary = details?.querySelector<HTMLElement>('summary');
          const style = getComputedStyle(element);
          const lineHeight = Number.parseFloat(style.lineHeight);
          const paddingTop = Number.parseFloat(style.paddingTop);
          const paddingBottom = Number.parseFloat(style.paddingBottom);
          const height = element.getBoundingClientRect().height;
          const clamp = style.getPropertyValue('-webkit-line-clamp');
          const maxHeight = style.maxHeight;
          element.style.maxHeight = 'none';
          const clampedHeight = element.getBoundingClientRect().height;
          element.style.maxHeight = maxHeight;
          return {
            tag: element.tagName,
            paddingTop,
            paddingBottom,
            ariaHidden: element.getAttribute('aria-hidden'),
            scrollHeight: element.scrollHeight,
            contentHeight: height - paddingTop - paddingBottom,
            clampedContentHeight: clampedHeight - paddingTop - paddingBottom,
            lineHeight,
            clamp,
            detailsOpen: details?.open,
            summaryText: (summary?.textContent ?? '').trim(),
            summaryVisible: summary?.checkVisibility() ?? false,
          };
        });
        assert.equal(preview.tag, 'PRE');
        assert.equal(preview.ariaHidden, 'true');
        assert.equal(preview.paddingTop, 11, `${locale}: frame padding stays inside the clamp`);
        assert.equal(preview.paddingBottom, 11, `${locale}: bottom padding stays inside the clamp`);
        assert.equal(preview.clamp, '10', `${locale}: preview clamps to ten lines`);
        assert.equal(preview.detailsOpen, false, `${locale}: full text starts collapsed`);
        assert.equal(preview.summaryVisible, true, `${locale}: expand summary is visible`);
        assert.ok(preview.summaryText.length > 0, `${locale}: expand summary has a label`);
        assert.ok(
          preview.scrollHeight > preview.contentHeight + preview.lineHeight,
          `${locale}: preview hides the remaining lines`,
        );
        assert.ok(
          Math.abs(preview.clampedContentHeight - 10 * preview.lineHeight) < 1,
          `${locale}: clamped height is ten whole lines of content`,
        );
        assert.ok(
          Math.abs(preview.contentHeight - 10 * preview.lineHeight) < 1,
          `${locale}: visible preview ends on a line boundary, not mid-line`,
        );
      }
    } finally {
      await page.close();
    }
  }),
]);
