import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';

import type { Page } from 'puppeteer-core';

import { buildLearningSite } from '../../build/build-learning-pages.ts';
import { launchTestBrowser } from '../../pages/browser-test-support.ts';

export const FIGURE_LANGUAGES = ['ru', 'en', 'he'] as const;

/** The guides of a site built for the test, opened as files on a wide screen. */
export const openFigurePages = async (
  t: TestContext,
  prefix: string,
): Promise<{
  page: Page;
  filesOf: (language: string) => Promise<string[]>;
  open: (language: string, file: string) => Promise<void>;
}> => {
  const siteDir = await mkdtemp(join(tmpdir(), prefix));
  t.after(() => rm(siteDir, { recursive: true, force: true }));
  await buildLearningSite(siteDir);
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const guides = (language: string): string => join(siteDir, language, 'guides');
  return {
    page,
    filesOf: async (language) =>
      (await readdir(guides(language))).filter((file) => file.endsWith('.html')),
    open: async (language, file) => {
      await page.goto(pathToFileURL(join(guides(language), file)).href, { waitUntil: 'load' });
    },
  };
};
