import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

import type { Page } from 'puppeteer-core';

import { buildLearningSite } from '../build/build-learning-pages.ts';
import { closeSiteServer, launchTestBrowser, startSiteServer } from './browser-test-support.ts';

const siteDir = await mkdtemp(join(tmpdir(), 'ai-pdlc-stage-links-'));
await buildLearningSite(siteDir);
const started = await startSiteServer(siteDir, '/ai-pdlc-learning-site');
const baseOrigin = `${started.origin}/ai-pdlc-learning-site`;
const browser = await launchTestBrowser();

after(async () => {
  await browser.close();
  await closeSiteServer(started.server);
  await rm(siteDir, { recursive: true, force: true });
});

const measureStages = async (page: Page) =>
  page.evaluate(() => {
    const one = <T>(element: T | null | undefined, where: string): T => {
      if (element === null || element === undefined)
        throw new Error(`${where}: a stage needs its number, name and both links`);
      return element;
    };
    const anchorAt = (x: number, y: number): HTMLAnchorElement | null => {
      const hit = document.elementFromPoint(x, y)?.closest('a');
      return hit instanceof HTMLAnchorElement ? hit : null;
    };
    const anchorOf = (element: Element): HTMLAnchorElement | null => {
      const box = element.getBoundingClientRect();
      return anchorAt(box.left + box.width / 2, box.top + box.height / 2);
    };
    const items = [...document.querySelectorAll('.route-track > li')];
    const stages = items.slice(0, -1).map((item) => {
      item.scrollIntoView({ block: 'center' });
      const links = [...item.querySelectorAll<HTMLAnchorElement>('.stage__links a')];
      const learning = one(links[0], item.id);
      const maturity = one(links[1], item.id);
      const mark = one(item.querySelector<HTMLElement>('.stage__mark'), item.id);
      const title = one(item.querySelector('h3'), item.id);
      return {
        learning: learning.href,
        titleLink: item.querySelector<HTMLAnchorElement>('.stage__title')?.href ?? null,
        markHit: anchorOf(mark)?.href ?? null,
        titleHit: anchorOf(title)?.href ?? null,
        learningHit: anchorOf(learning) === learning,
        maturityHit: anchorOf(maturity) === maturity,
      };
    });
    return {
      stageCount: document.querySelectorAll('.stage:not(.stage--future)').length,
      titleCount: document.querySelectorAll('.stage__title').length,
      futureLinks: document.querySelectorAll('.stage--future a').length,
      stages,
    };
  });

const landings = [
  ['en', '/index.html'],
  ['ru', '/ru/index.html'],
  ['he', '/he/index.html'],
] as const;

/** Pixels and text size: a computer, the narrowest row of seven stages and a phone. */
const screens = [
  [1440, 100],
  [1024, 100],
  [1024, 160],
  [360, 100],
  [360, 160],
] as const;

const targets = landings.flatMap(([locale, path]) =>
  screens.map(([width, text]) => ({ locale, path, width, text })),
);

const checkLanding = async (
  page: Page,
  target: { locale: string; path: string; width: number; text: number },
) => {
  const { locale, path, width, text } = target;
  await page.setViewport({ width, height: 900 });
  await page.goto(baseOrigin + path, { waitUntil: 'networkidle0' });
  await page.evaluate((percent) => {
    document.documentElement.style.fontSize = `${percent}%`;
  }, text);
  const measured = await measureStages(page);
  const context = `${locale} at ${width} px, text ${text}%`;
  assert.equal(measured.stageCount, 7, `${context}: the map has exactly seven stages`);
  assert.equal(measured.titleCount, 7, `${context}: the seven names are links`);
  assert.equal(measured.futureLinks, 0, `${context}: the future stage has no link`);
  measured.stages.forEach((stage, index) => {
    const at = `${context}: stage ${index + 1}`;
    assert.equal(stage.titleLink, stage.learning, `${at}: the name opens the Learning page`);
    assert.equal(stage.markHit, stage.learning, `${at}: the number is inside the link`);
    assert.equal(stage.titleHit, stage.learning, `${at}: the title line is inside the link`);
    assert.ok(stage.learningHit, `${at}: the Learning link stays on top`);
    assert.ok(stage.maturityHit, `${at}: the Maturity level link stays on top`);
  });
};

await test('the number and the name of every stage open the same lesson as its Learning link', async () => {
  const page = await browser.newPage();
  try {
    for (const target of targets) await checkLanding(page, target);
  } finally {
    await page.close();
  }
});
