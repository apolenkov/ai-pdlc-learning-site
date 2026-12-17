import assert from 'node:assert/strict';
import test from 'node:test';

import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';

import { findChrome } from './find-chrome.ts';
import { translateHtml } from './i18n/html.ts';

declare global {
  interface Window {
    CourseRuntime: typeof import('./i18n/runtime.ts');
  }
}

await test('Hebrew build output and runtime agree on attributes, marked pre, RLM, entities and self-closing labels', async (t) => {
  const dictionary = { Label: 'OpenSpec שלום' };
  const source = [
    '<p id="attr" title="10 000 שורות" aria-label="בדיקה 10 000">x</p>',
    '<pre id="prompt" data-i18n-pre="prompt"><code>בדיקה 10 000</code></pre>',
    '<svg id="diagram"><text id="spaced">\n  Label</text><text id="entity">&quot;שלום&quot; 10 000</text><text id="self"/></svg>',
    '<p id="after">OpenSpec שלום</p>',
    '<text id="html-text">OpenSpec שלום</text>',
    '<script id="script">const s = "בדיקה ב <code>x</code>";</script>',
    '<textarea id="area">בדיקה ב <code>x</code></textarea>',
  ].join('');
  const built = translateHtml(source, 'he', dictionary);
  assert.ok(
    built.includes('<p id="attr" title="10\u00a0000 שורות" aria-label="בדיקה 10\u00a0000">x</p>'),
    'untranslated attributes localize at build time',
  );
  assert.ok(
    built.includes('<pre id="prompt" data-i18n-pre="prompt"><code>בדיקה 10\u00a0000</code></pre>'),
    'untranslated marked pre localizes at build time',
  );
  assert.ok(
    built.includes(
      '<svg id="diagram"><text id="spaced">\n  \u200fOpenSpec שלום</text>' +
        '<text id="entity">&quot;שלום&quot; 10\u00a0000</text><text id="self"/></svg>',
    ),
    'leading space keeps one RLM and an entity-hidden Hebrew start gets no false RLM',
  );
  assert.ok(built.includes('<p id="after">OpenSpec שלום</p>'), 'self-closing text does not leak');
  assert.ok(
    built.includes('<text id="html-text">OpenSpec שלום</text>'),
    'text outside svg is not an SVG label',
  );
  assert.ok(
    built.includes('<script id="script">const s = "בדיקה ב <code>x</code>";</script>'),
    'script text stays byte-identical',
  );
  assert.ok(
    built.includes('<textarea id="area">בדיקה ב <code>x</code></textarea>'),
    'textarea text stays byte-identical',
  );

  const bundle = await build({
    absWorkingDir: process.cwd(),
    entryPoints: ['scripts/i18n/runtime.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'CourseRuntime',
    write: false,
  });
  const browser = await puppeteer.launch({
    executablePath: await findChrome(),
    headless: true,
    args: ['--use-mock-keychain', ...(process.env.CI === 'true' ? ['--no-sandbox'] : [])],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="he" dir="rtl"><body>${built}</body></html>`);
  const snapshot = () =>
    page.evaluate(() => ({
      html: document.body.innerHTML,
      attrTitle: document.querySelector('#attr')?.getAttribute('title'),
      attrAria: document.querySelector('#attr')?.getAttribute('aria-label'),
      prompt: document.querySelector('#prompt')?.textContent,
      spaced: document.querySelector('#spaced')?.textContent,
      entity: document.querySelector('#entity')?.textContent,
      after: document.querySelector('#after')?.textContent,
    }));
  const before = await snapshot();
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  await page.evaluate((dict) => {
    window.CourseRuntime.installRuntimeTranslation(dict, document, { locale: 'he' });
  }, dictionary);
  assert.deepEqual(await snapshot(), before);
});
