import assert from 'node:assert/strict';
import test from 'node:test';

import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';

import { findChrome } from './find-chrome.ts';

declare global {
  interface Window {
    CourseRuntime: typeof import('./i18n/runtime.ts');
  }
}

await test('English runtime translates initial and later UI while preserving commands', async (t) => {
  const bundle = await build({
    absWorkingDir: process.cwd(),
    entryPoints: ['scripts/i18n/runtime-entry.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    write: false,
  });
  const browser = await puppeteer.launch({
    executablePath: await findChrome(),
    headless: true,
    args: process.env.CI === 'true' ? ['--no-sandbox'] : [],
  });
  t.after(() => browser.close());

  const page = await browser.newPage();
  await page.setContent(`<!doctype html>
    <html lang="en"><head></head><body>
      <p id="initial">Read the next step</p>
      <button id="button" aria-label="Open example" data-label="Read the next step">Open example</button>
      <button id="command-label" aria-label="Скопировать: git status --short">Copy command</button>
      <pre id="command"><code>npm test</code></pre>
      <svg id="diagram"><title>Example diagram</title><text x="5" y="10">Read the next step</text></svg>
    </body></html>`);
  await page.evaluate(() => {
    window.courseEnglishDictionary = {
      'Read the next step': 'Continue to the next step',
      Скопировать: 'Copy',
      'Open example': 'Open the example',
      'Example diagram': 'English diagram',
      'npm test': 'run the tests',
      'A later message': 'English later message',
      'English later message': 'A later message',
      'A later action': 'English later action',
      'A late diagram label': 'English diagram label',
      'Russian page title': 'English page title',
    };
  });
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });

  assert.equal(
    await page.$eval('#initial', (node) => node.textContent),
    'Continue to the next step',
  );
  assert.equal(await page.$eval('#button', (node) => node.textContent), 'Open the example');
  assert.equal(
    await page.$eval('#button', (node) => node.getAttribute('aria-label')),
    'Open the example',
  );
  assert.equal(
    await page.$eval('#button', (node) => node.getAttribute('data-label')),
    'Continue to the next step',
  );
  assert.equal(
    await page.$eval('#command-label', (node) => node.getAttribute('aria-label')),
    'Copy: git status --short',
  );
  assert.equal(await page.$eval('#command', (node) => node.textContent), 'npm test');
  assert.equal(await page.$eval('#diagram title', (node) => node.textContent), 'English diagram');
  assert.equal(
    await page.$eval('#diagram text', (node) => node.textContent),
    'Continue to the next step',
  );

  await page.evaluate(() => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<p id="dialog-copy">A later message</p>';
    document.body.append(dialog);
    document.querySelector('#button')?.setAttribute('aria-label', 'A later action');
    document.querySelector('#initial')!.firstChild!.textContent = 'Read the next step';
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.textContent = 'A late diagram label';
    document.querySelector('#diagram')?.append(label);
  });
  await page.waitForFunction(() => {
    return (
      document.querySelector('#dialog-copy')?.textContent === 'English later message' &&
      document.querySelector('#button')?.getAttribute('aria-label') === 'English later action' &&
      document.querySelector('#initial')?.textContent === 'Continue to the next step' &&
      document.querySelector('#diagram text:last-child')?.textContent === 'English diagram label'
    );
  });
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 80)));
  assert.equal(
    await page.$eval('#dialog-copy', (node) => node.textContent),
    'English later message',
  );
  await page.evaluate(() => {
    document.title = 'Russian page title · AI PDLC Learning';
  });
  await page.waitForFunction(() => document.title === 'English page title · AI PDLC Learning');

  assert.equal(await page.$eval('#command', (node) => node.textContent), 'npm test');
  assert.equal(await page.$eval('#command code', (node) => node.textContent), 'npm test');
});

await test('English runtime translates a dynamic copy label through the page dictionary', async (t) => {
  const bundle = await build({
    absWorkingDir: process.cwd(),
    entryPoints: ['scripts/i18n/runtime-entry.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    write: false,
  });
  const browser = await puppeteer.launch({ executablePath: await findChrome(), headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(
    '<html lang="en"><body><button id="copy" aria-label="Скопировать: Label from the dictionary">Copy</button></body></html>',
  );
  await page.evaluate(() => {
    window.courseEnglishDictionary = {
      Скопировать: 'Copy',
      'Label from the dictionary': 'Translated label',
    };
  });
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  assert.equal(
    await page.$eval('#copy', (node) => node.getAttribute('aria-label')),
    'Copy: Translated label',
  );
});

await test('runtime accepts another locale without running English rules on Russian pages', async (t) => {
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
    args: process.env.CI === 'true' ? ['--no-sandbox'] : [],
  });
  t.after(() => browser.close());

  const russianPage = await browser.newPage();
  await russianPage.setContent(
    '<html lang="ru"><body><p id="copy">Read the next step</p></body></html>',
  );
  await russianPage.addScriptTag({ content: bundle.outputFiles[0]!.text });
  await russianPage.evaluate(() => {
    window.CourseRuntime.installRuntimeTranslation(
      { 'Read the next step': 'Localized sample' },
      document,
      { locale: 'en' },
    );
  });
  assert.equal(await russianPage.$eval('#copy', (node) => node.textContent), 'Read the next step');

  const alternatePage = await browser.newPage();
  await alternatePage.setContent(
    '<html lang="he"><body><p id="copy">Read the next step</p>' +
      '<button id="dynamic-label">Play video</button>' +
      '<p id="dynamic">На этом шаге вы провели меньше минуты, на всём маршруте — меньше минуты. ' +
      'Время хранится только в этом браузере и никуда не отправляется; считается, пока вкладка на экране.</p></body></html>',
  );
  await alternatePage.addScriptTag({ content: bundle.outputFiles[0]!.text });
  await alternatePage.evaluate(() => {
    window.courseEnglishDictionary = { 'Read the next step': 'English default text' };
    window.CourseRuntime.installRuntimeTranslation();
    window.CourseRuntime.installRuntimeTranslation(
      { 'Read the next step': 'Localized sample' },
      document,
      {
        locale: 'he',
        translateDynamicText: (value) =>
          value.startsWith('Ролик 3:58 · ') ? 'Clip 3:58 · Localized title' : undefined,
      },
    );
    document
      .querySelector('#dynamic-label')
      ?.setAttribute('aria-label', 'Ролик 3:58 · Русское название');
  });
  assert.equal(await alternatePage.$eval('#copy', (node) => node.textContent), 'Localized sample');
  await alternatePage.waitForFunction(
    () =>
      document.querySelector('#dynamic-label')?.getAttribute('aria-label') ===
      'Clip 3:58 · Localized title',
  );
  assert.equal(
    await alternatePage.$eval('#dynamic-label', (node) => node.getAttribute('aria-label')),
    'Clip 3:58 · Localized title',
  );
  assert.equal(
    await alternatePage.$eval('#dynamic', (node) => node.textContent),
    'На этом шаге вы провели меньше минуты, на всём маршруте — меньше минуты. ' +
      'Время хранится только в этом браузере и никуда не отправляется; считается, пока вкладка на экране.',
    'English-only generated text rules do not run for other locales',
  );
});

await test('English runtime translates a marked prompt whose text a page enhancement split', async (t) => {
  const bundle = await build({
    absWorkingDir: process.cwd(),
    entryPoints: ['scripts/i18n/runtime-entry.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    write: false,
  });
  const browser = await puppeteer.launch({ executablePath: await findChrome(), headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  // The site wraps "--" in a nobr span, so the prompt arrives as several text nodes.
  await page.setContent(
    '<html lang="en"><body><pre id="prompt" data-i18n-pre="prompt"><code>Сравни git diff main...HEAD <span class="nobr-flag">--</span> spec.md и остановись.</code></pre><p id="after">Готово</p></body></html>',
  );
  await page.evaluate(() => {
    window.courseEnglishDictionary = {
      'Сравни git diff main...HEAD -- spec.md и остановись.':
        'Compare git diff main...HEAD -- spec.md and stop.',
      Готово: 'Done',
    };
  });
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  assert.equal(
    await page.$eval('#prompt', (node) => node.textContent),
    'Compare git diff main...HEAD -- spec.md and stop.',
  );
  assert.equal(await page.$eval('#after', (node) => node.textContent), 'Done');
});

await test('Hebrew runtime localizes numbers, SVG direction and code prefixes and keeps commands intact', async (t) => {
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
    args: process.env.CI === 'true' ? ['--no-sandbox'] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(
    `<!doctype html><html lang="he"><body>
      <p id="number">10 000 שורות ו-24 חודשים</p>
      <p id="prefix">פתחו את הקובץ ב- <code>design.md</code></p>
      <p id="word">שמרו את הקובץ <code>design.md</code></p>
      <svg id="diagram"><text id="mixed">OpenSpec 10 000 שלבים</text><text id="hebrew">בדיקה 10 000</text><text id="latin">OpenSpec</text></svg>
      <pre id="command"><code>echo 10 000 &amp;&amp; ו-24</code></pre>
      <pre id="prompt" data-i18n-pre="prompt"><code>הרצו 10 000 פעמים</code></pre>
      <p id="attr" title="10 000 שורות">x</p>
    </body></html>`,
  );
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  await page.evaluate(() => {
    window.CourseRuntime.installRuntimeTranslation({ unused: 'unused' }, document, {
      locale: 'he',
    });
  });
  const initial = await page.evaluate(() => {
    const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';
    const prefix = document.querySelector('#prefix')!;
    return {
      number: text('#number'),
      prefix: prefix.firstChild?.textContent,
      word: document.querySelector('#word')?.firstChild?.textContent,
      mixed: text('#mixed'),
      hebrew: text('#hebrew'),
      latin: text('#latin'),
      command: text('#command'),
      prompt: text('#prompt'),
      title: document.querySelector('#attr')?.getAttribute('title'),
    };
  });
  assert.deepEqual(initial, {
    number: '10\u00a0000 שורות ו\u05be24 חודשים',
    prefix: 'פתחו את הקובץ ב-',
    word: 'שמרו את הקובץ ',
    mixed: '\u200fOpenSpec 10\u00a0000 שלבים',
    hebrew: 'בדיקה 10\u00a0000',
    latin: 'OpenSpec',
    command: 'echo 10 000 && ו-24',
    prompt: 'הרצו 10\u00a0000 פעמים',
    title: '10\u00a0000 שורות',
  });

  await page.evaluate(() => {
    const late = document.createElement('p');
    late.id = 'late';
    late.textContent = 'שורות 1 000 ו-3';
    document.body.append(late);
    document.querySelector('#attr')?.setAttribute('title', 'בדיקה 10 000');
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.id = 'late-svg';
    label.textContent = 'Git 10 000 שלבים';
    document.querySelector('#diagram')?.append(label);
  });
  await page.waitForFunction(
    () =>
      document.querySelector('#late')?.textContent === 'שורות 1\u00a0000 ו\u05be3' &&
      document.querySelector('#attr')?.getAttribute('title') === 'בדיקה 10\u00a0000' &&
      document.querySelector('#late-svg')?.textContent === '\u200fGit 10\u00a0000 שלבים',
  );
  assert.equal(await page.$eval('#command', (node) => node.textContent), 'echo 10 000 && ו-24');
});

await test('Hebrew runtime localizes digit groups, SVG direction and inline-code prefixes', async (t) => {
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
  await page.setContent(
    '<!doctype html><html lang="he" dir="rtl"><body>' +
      '<p id="prose">בדיקה 10 000 ו-24 חודשים</p>' +
      '<svg id="diagram"><text id="mixed">OpenSpec 10 000 שורות</text>' +
      '<text id="hebrew">בדיקה 10 000</text><text id="latin">OpenSpec</text></svg>' +
      '<p id="prefixed">שמרו את הקובץ ב- <code>design.md</code></p>' +
      '<p id="ordinary">שמרו את התיקייה <code>design.md</code></p>' +
      '<pre id="command"><code>echo 10 000 &amp;&amp; ו-24</code></pre>' +
      '<pre id="prompt" data-i18n-pre="prompt"><code>Run 10 000 times</code></pre>' +
      '<p id="attr" title="10 000 שורות" aria-label="בדיקה 10 000">x</p>' +
      '</body></html>',
  );
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  await page.evaluate(() => {
    window.CourseRuntime.installRuntimeTranslation(
      { 'Run 10 000 times': 'הרצו 10 000 פעמים' },
      document,
      { locale: 'he' },
    );
    const late = document.createElement('p');
    late.id = 'late';
    late.textContent = 'שורות 1 000 ו-3';
    document.body.append(late);
  });
  await page.waitForFunction(
    () => document.querySelector('#late')?.textContent === 'שורות 1\u00a0000 ו\u05be3',
  );
  assert.deepEqual(
    await page.evaluate(() => ({
      prose: document.querySelector('#prose')?.textContent,
      mixed: document.querySelector('#mixed')?.textContent,
      hebrew: document.querySelector('#hebrew')?.textContent,
      latin: document.querySelector('#latin')?.textContent,
      prefixed: document.querySelector('#prefixed')?.firstChild?.textContent,
      ordinary: document.querySelector('#ordinary')?.firstChild?.textContent,
      command: document.querySelector('#command code')?.textContent,
      prompt: document.querySelector('#prompt')?.textContent,
      title: document.querySelector('#attr')?.getAttribute('title'),
      aria: document.querySelector('#attr')?.getAttribute('aria-label'),
    })),
    {
      prose: 'בדיקה 10\u00a0000 ו\u05be24 חודשים',
      mixed: '\u200fOpenSpec 10\u00a0000 שורות',
      hebrew: 'בדיקה 10\u00a0000',
      latin: 'OpenSpec',
      prefixed: 'שמרו את הקובץ ב-',
      ordinary: 'שמרו את התיקייה ',
      command: 'echo 10 000 && ו-24',
      prompt: 'הרצו 10\u00a0000 פעמים',
      title: '10\u00a0000 שורות',
      aria: 'בדיקה 10\u00a0000',
    },
  );
});
