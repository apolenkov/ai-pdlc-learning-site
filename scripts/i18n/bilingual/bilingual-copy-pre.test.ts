import assert from 'node:assert/strict';
import test from 'node:test';

import { bundleTestScript, launchTestBrowser } from '../../site/pages/browser-test-support.ts';
import { translateHtml } from '../html.ts';

declare global {
  interface Window {
    CourseCopyButtons: { mountCopyButtons: () => void };
    CourseRuntime: typeof import('../runtime.ts');
    copiedText?: string;
  }
}

const dictionary = {
  'Write a short plan.': 'Напиши краткий план.',
  'Read the file and check the path `docs/intent.md`.':
    'Прочитай файл и проверь путь `docs/intent.md`.',
};

await test('only explicitly marked prompt and template content translates, and Copy uses the translated text', async (t) => {
  const html = translateHtml(
    '<pre data-i18n-pre="prompt"><code>Write a short plan.</code></pre>' +
      '<pre id="command"><code>git status --short</code></pre>' +
      '<code data-i18n-inline="prompt">Read the file and check the path `docs/intent.md`.</code>' +
      '<code id="literal">Write a short plan.</code>',
    'ru',
    dictionary,
  );
  assert.match(html, /<pre data-i18n-pre="prompt"><code>Напиши краткий план\.<\/code><\/pre>/u);
  assert.match(html, /<pre id="command"><code>git status --short<\/code><\/pre>/u);
  assert.match(
    html,
    /<code data-i18n-inline="prompt">Прочитай файл и проверь путь `docs\/intent\.md`\.<\/code>/u,
  );
  assert.match(html, /<code id="literal">Write a short plan\.<\/code>/u);

  const runtimeBundle = await bundleTestScript('scripts/i18n/runtime.ts', 'CourseRuntime');
  const copyBundle = await bundleTestScript(
    'docs/pages/sdlc-development/guides/renderer/text/copy-buttons.ts',
    'CourseCopyButtons',
  );
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(
    '<html lang="ru"><body>' +
      '<div class="step-example"><button class="copy-example">Copy</button>' +
      '<pre data-i18n-pre="template"><code>Write a short plan.</code></pre>' +
      '<span class="copy-status" role="status"></span></div>' +
      '<pre id="command"><code>git status --short</code></pre>' +
      '</body></html>',
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string): Promise<void> => {
          window.copiedText = text;
          return Promise.resolve();
        },
      },
    });
  });
  await page.addScriptTag({ content: runtimeBundle });
  await page.evaluate((translations) => {
    window.CourseRuntime.installRuntimeTranslation(translations, document, { locale: 'ru' });
  }, dictionary);
  await page.waitForFunction(
    () =>
      document.querySelector('[data-i18n-pre="template"]')?.textContent === 'Напиши краткий план.',
  );
  await page.addScriptTag({ content: copyBundle });
  await page.evaluate(() => {
    window.CourseCopyButtons.mountCopyButtons();
  });
  await page.click('.copy-example');
  await page.waitForFunction(() => window.copiedText === 'Напиши краткий план.');
  assert.equal(await page.$eval('#command', (node) => node.textContent), 'git status --short');
});
