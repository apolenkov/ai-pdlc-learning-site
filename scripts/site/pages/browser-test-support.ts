import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';

import { build } from 'esbuild';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';

import { lessonIdOf } from '../../guides/lesson-page.ts';
import { findChrome } from '../../lib/find-chrome.ts';
import { buildLearningSite } from '../build/build-learning-pages.ts';
import { serve } from '../build/pages/preview-pages.ts';

const INTERNAL_ERROR = 500;

/** Four tests start Chrome at once, so a busy Mac can need far more than the default 30 seconds. */
const LAUNCH_TIMEOUT_MS = 120_000;

/** Launch the system browser with the sandbox flag needed in CI containers. */
export const launchTestBrowser = async (): Promise<Browser> =>
  puppeteer.launch({
    executablePath: await findChrome(),
    headless: true,
    timeout: LAUNCH_TIMEOUT_MS,
    args: process.env.CI === 'true' ? ['--no-sandbox'] : [],
  });

/** Serve a built site on an ephemeral loopback port, optionally under the Pages base path. */
export const startSiteServer = async (
  siteDir: string,
  basePath = '',
): Promise<{ server: Server; origin: string }> => {
  const server = createServer((request, response) => {
    void serve(siteDir, request, response, basePath).catch(() => {
      if (!response.headersSent) response.writeHead(INTERNAL_ERROR).end();
      else response.destroy();
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return { server, origin: `http://127.0.0.1:${address.port}` };
};

/** Resolves when the server has closed its last connection. */
export const closeSiteServer = (server: Server): Promise<void> =>
  new Promise((done) => {
    server.close(() => {
      done();
    });
  });

/** Refuse requests outside the local test site so pages never reach the network. */
export const restrictPageToOrigin = async (page: Page, origin: string): Promise<void> => {
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    if (request.url().startsWith(origin)) void request.continue().catch(() => undefined);
    else void request.abort().catch(() => undefined);
  });
};

/** The names of the built HTML files in a folder whose markup is of the wanted kind. */
export const builtPages = async (
  folder: string,
  wanted: (html: string) => boolean,
): Promise<string[]> => {
  const files = (await readdir(folder)).filter((name) => name.endsWith('.html'));
  const kept = await Promise.all(
    files.map(async (file) => wanted(await readFile(join(folder, file), 'utf8'))),
  );
  return files.filter((_file, index) => kept[index]);
};

/** The built pages of a language that come from the lesson data. */
export const builtLessons = (guides: string): Promise<string[]> =>
  builtPages(guides, (html) => lessonIdOf(html) !== null);

/** Build the site into a temporary directory and open an isolated page on it. */
export const openBuiltSitePage = async (
  t: TestContext,
  prefix: string,
): Promise<{ output: string; origin: string; page: Page }> => {
  const output = await mkdtemp(join(tmpdir(), prefix));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildLearningSite(output);
  const { server, origin } = await startSiteServer(output);
  t.after(() => server.close());
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await restrictPageToOrigin(page, origin);
  return { output, origin, page };
};

/** Resolves when the browser has drawn the page after the last change. */
export const waitForPaint = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            done();
          }),
        ),
      ),
  );

/** Bundle a browser script for a test page. */
export const bundleTestScript = async (
  entryPoint: string,
  globalName?: string,
): Promise<string> => {
  const result = await build({
    absWorkingDir: process.cwd(),
    entryPoints: [entryPoint],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    ...(globalName ? { globalName } : {}),
    write: false,
  });
  const [output] = result.outputFiles;
  assert.ok(output);
  return output.text;
};
