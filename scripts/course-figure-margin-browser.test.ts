import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer-core';

import { buildLearningSite } from './build-learning-pages.ts';
import { findChrome } from './find-chrome.ts';

const LANGUAGES = ['ru', 'en', 'he'] as const;

type LabelBox = {
  label: string;
  file: string;
  anchor: string;
  cardWidth: number;
  width: number;
  left: number;
  right: number;
  cardRatio: number;
  availableRatio: number;
  pane: string;
  variant: string;
};

const measureLabels = async (page: import('puppeteer-core').Page): Promise<LabelBox[]> =>
  page.evaluate(() => {
    const rows: LabelBox[] = [];
    const panels = [...document.querySelectorAll<HTMLElement>('[data-figure-stepper] [data-pane]')];
    const displays = panels.map((panel) => panel.style.display);
    for (const panel of panels) panel.style.display = 'block';
    try {
      for (const svg of document.querySelectorAll<SVGSVGElement>('.course-figure svg')) {
        const pane = svg.closest<HTMLElement>('[data-pane]')?.dataset.pane ?? '';
        const variant = svg.closest('.layout-shift__narrow')
          ? 'narrow'
          : svg.closest('.layout-shift__wide')
            ? 'wide'
            : '';
        const cards = [...svg.querySelectorAll('rect')]
          .map((rect) => (rect as SVGGraphicsElement).getBBox())
          .filter((box) => box.width > 40 && box.height > 24)
          .map((box) => ({ x: box.x, y: box.y, w: box.width, h: box.height }));
        for (const text of svg.querySelectorAll('text')) {
          const label = (text.textContent ?? '').replace(/\s+/gu, ' ').trim();
          if (!label) continue;
          const box = (text as SVGGraphicsElement).getBBox();
          if (!box.width) continue;
          const centerX = box.x + box.width / 2;
          const centerY = box.y + box.height / 2;
          const card = cards
            .filter(
              (candidate) =>
                centerX > candidate.x &&
                centerX < candidate.x + candidate.w &&
                centerY > candidate.y &&
                centerY < candidate.y + candidate.h,
            )
            .sort((a, b) => a.w * a.h - b.w * b.h)[0];
          if (!card) continue;
          const left = box.x - card.x;
          const right = card.x + card.w - (box.x + box.width);
          const anchor = text.getAttribute('text-anchor') ?? '';
          const centered = anchor === 'middle';
          const slack = centered ? Math.min(left, right) : right;
          const available = centered ? card.w : card.x + card.w - box.x;
          rows.push({
            label,
            file: location.pathname.split('/').slice(-3).join('/'),
            anchor,
            cardWidth: Number(card.w.toFixed(1)),
            width: Number(box.width.toFixed(1)),
            left: Number(left.toFixed(1)),
            right: Number(right.toFixed(1)),
            cardRatio: slack / card.w,
            availableRatio: slack / available,
            pane,
            variant,
          });
        }
      }
    } finally {
      panels.forEach((panel, index) => {
        panel.style.display = displays[index] ?? '';
      });
    }
    return rows;
  });

await test('every figure label keeps at least 10% width slack in Arial on wide and narrow layouts', async (t) => {
  const siteDir = await mkdtemp(join(tmpdir(), 'course-figure-margin-'));
  t.after(() => rm(siteDir, { recursive: true, force: true }));
  await buildLearningSite(siteDir);
  const browser = await puppeteer.launch({
    executablePath: await findChrome(),
    headless: true,
    args: ['--use-mock-keychain', ...(process.env.CI === 'true' ? ['--no-sandbox'] : [])],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const width of [1440, 390]) {
    await page.setViewport({ width, height: 900 });
    for (const language of LANGUAGES) {
      const guides = join(siteDir, language, 'guides');
      const files = (await readdir(guides)).filter((file) => file.endsWith('.html'));
      let measured = 0;
      const narrow: string[] = [];
      const variants = new Set<string>();
      const panes = new Set<string>();
      for (const file of files) {
        await page.goto(pathToFileURL(join(guides, file)).href, { waitUntil: 'load' });
        await page.evaluate(() => {
          document.documentElement.style.setProperty('--course-font-body', 'Arial');
          document.documentElement.style.setProperty('--course-font-mono', '"Courier New"');
        });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        });
        const rows = await measureLabels(page);
        measured += rows.length;
        for (const row of rows) {
          variants.add(row.variant);
          if (row.pane) panes.add(row.pane);
          if (row.cardRatio < 0.1 || row.availableRatio < 0.1)
            narrow.push(
              `${width}px ${language}/guides/${file}: ${JSON.stringify(row.label)} card=${(row.cardRatio * 100).toFixed(1)}% avail=${(row.availableRatio * 100).toFixed(1)}% (w=${row.width} card=${row.cardWidth} anchor=${row.anchor || 'start'} pane=${row.pane || '-'} variant=${row.variant || '-'})`,
            );
        }
      }
      assert.ok(measured > 100, `${width}px ${language}: labels were measured (${measured})`);
      if (width === 390)
        assert.ok(variants.has('narrow'), `${width}px ${language}: narrow layout was measured`);
      assert.ok(panes.size > 1, `${width}px ${language}: stepper panels were measured`);
      assert.deepEqual(
        narrow.slice(0, 20),
        [],
        `${width}px ${language}: ${narrow.length} labels have less than 10% width slack`,
      );
    }
  }
});
