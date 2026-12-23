import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';

import type { Page } from 'puppeteer-core';

import {
  LESSON_CHECKS,
  PROGRESS_KEY,
  READING_KEY,
} from '../../../docs/pages/sdlc-development/route-strip/progress.ts';
import { fileFailure } from '../../../docs/pages/sdlc-development/route-strip/progress-panel.ts';
import { storageNotice } from '../../../docs/pages/sdlc-development/route-strip/storage-notice.ts';
import { openBuiltSitePage } from '../../lib/browser-test-support.ts';

const clearStorage = async (page: Page, origin: string): Promise<void> => {
  await page.goto(`${origin}/en/guides/index.html`, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.clear();
  });
};

await test('the intent course saves self-check marks on steps i1 and i4 and keeps them after reload', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-progress-');
  for (const [path, stage] of [
    ['/en/guides/i1-effect.html', 'i1'],
    ['/en/guides/i4-accept.html', 'i4'],
  ] as const) {
    await clearStorage(page, origin);
    await page.goto(origin + path, { waitUntil: 'load' });
    const checks = LESSON_CHECKS[stage] ?? [];
    assert.ok(checks.length > 0, stage);
    await page.$$eval('button.check__toggle', (buttons) => {
      for (const button of buttons) button.click();
    });
    const stored = await page.evaluate(
      (key, lesson) => {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (!value || typeof value !== 'object' || !('marks' in value)) return null;
        const marks = value.marks;
        if (!marks || typeof marks !== 'object') return null;
        const selected: unknown = Reflect.get(marks, lesson);
        if (!Array.isArray(selected)) return null;
        return selected.filter((item): item is string => typeof item === 'string');
      },
      PROGRESS_KEY,
      stage,
    );
    assert.deepEqual([...(stored ?? [])].sort(), [...checks].sort(), stage);
    await page.reload({ waitUntil: 'load' });
    const checked = await page.$$eval('button.check__toggle', (buttons) =>
      buttons.map((button) => button.getAttribute('aria-checked')),
    );
    assert.deepEqual(
      checked,
      checks.map(() => 'true'),
      stage,
    );
  }
});

await test('a click inside a check item link, summary or a text selection changes no mark', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-progress-click-');
  await clearStorage(page, origin);
  await page.goto(`${origin}/en/guides/p3-sdd.html`, { waitUntil: 'load' });
  const firstToggle = 'li[data-check] button.check__toggle';
  const checked = () => page.$eval(firstToggle, (button) => button.getAttribute('aria-checked'));

  await page.evaluate(() => {
    const link = document.querySelector('li[data-check] a');
    link?.addEventListener('click', (event) => {
      event.preventDefault();
    });
  });
  await page.click('li[data-check] a');
  assert.equal(await checked(), 'false', 'a nested link does not toggle the item');

  await page.evaluate(() => {
    const item = document.querySelector('li[data-check]');
    item?.insertAdjacentHTML(
      'beforeend',
      '<details><summary>Answer</summary><p>Body</p></details>',
    );
  });
  await page.click('li[data-check] summary');
  assert.equal(await checked(), 'false', 'a summary does not toggle the item');

  const drag = await page.evaluate(() => {
    const item = document.querySelector('li[data-check]');
    const text = [...(item?.childNodes ?? [])].find((node) => node.nodeType === Node.TEXT_NODE);
    if (!text) throw new Error('no check text');
    const range = document.createRange();
    range.selectNodeContents(text);
    const rect = range.getBoundingClientRect();
    return {
      x: rect.left + 2,
      x2: Math.min(rect.right - 2, rect.left + 160),
      y: rect.top + rect.height / 2,
    };
  });
  await page.mouse.move(drag.x, drag.y);
  await page.mouse.down();
  await page.mouse.move(drag.x2, drag.y);
  await page.mouse.up();
  const selected = await page.evaluate(() => window.getSelection()?.toString().trim() ?? '');
  assert.ok(selected.length > 0, 'text is selected');
  assert.equal(await checked(), 'false', 'a text selection does not toggle the item');

  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await page.mouse.click(drag.x2 - 4, drag.y);
  assert.equal(await checked(), 'true', 'the free item text toggles the mark');
  await page.click(firstToggle);
  assert.equal(await checked(), 'false', 'the toggle button toggles the mark back');
});

await test('double and triple click on a check item word keep the mark unchanged', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-progress-multi-');
  await clearStorage(page, origin);
  await page.goto(`${origin}/en/guides/p3-sdd.html`, { waitUntil: 'load' });
  const item = 'li[data-check]';
  const checked = () =>
    page.$eval(`${item} button.check__toggle`, (button) => button.getAttribute('aria-checked'));
  assert.equal(await checked(), 'false');
  await page.click(item, { count: 2 });
  assert.equal(await checked(), 'false', 'double click keeps the mark');
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await page.click(item, { count: 3 });
  assert.equal(await checked(), 'false', 'triple click keeps the mark');
});

type ContinueState = Readonly<{
  label: string;
  caption: string;
  href: string;
  next: string | null;
  nextHref: string | null;
}>;

type PanelState = Readonly<{
  summary: string;
  video: string;
  actionsShown: boolean;
  message: string;
  passed: readonly string[];
}>;

const START_ON_MAP: ContinueState = {
  label: 'Start learning',
  caption: '',
  href: 'p1-zachem.html',
  next: null,
  nextHref: null,
};

const CONTINUE_ON_MAP: ContinueState = {
  label: 'Continue',
  caption: 'Step 1 · Requirements in Git, section 2',
  href: 's1-git.html#step-02',
  next: 'Next: Step 2 · Review and agree on requirements',
  nextHref: 's2-review.html',
};

const readContinue = (page: Page): Promise<ContinueState> =>
  page.evaluate(() => {
    const button = document.querySelector<HTMLAnchorElement>('[data-continue]');
    if (!button) throw new Error('The continue button is missing');
    const caption = document.querySelector('[data-continue-caption]');
    const next = document.querySelector<HTMLAnchorElement>('[data-continue-next] a');
    return {
      label: button.textContent.replace(/\s+/gu, ' ').trim(),
      caption: caption ? caption.textContent.replace(/\s+/gu, ' ').trim() : '',
      href: button.getAttribute('href') ?? '',
      next: next ? next.textContent.replace(/\s+/gu, ' ').trim() : null,
      nextHref: next ? (next.getAttribute('href') ?? '') : null,
    };
  });

const readPanel = (page: Page): Promise<PanelState> =>
  page.evaluate(() => {
    const steps = document.querySelector('#pp-steps');
    const video = document.querySelector('#pp-video');
    const actions = document.querySelector<HTMLElement>('#pp-actions');
    const message = document.querySelector('#pp-message');
    return {
      summary: steps ? steps.textContent.replace(/\s+/gu, ' ').trim() : '',
      video: video ? video.textContent.replace(/\s+/gu, ' ').trim() : '',
      actionsShown: actions !== null && actions.hidden === false,
      message: message ? message.textContent.trim() : '',
      passed: [...document.querySelectorAll('#course-map [data-route-id][data-passed]')].map(
        (row) => row.getAttribute('data-route-id') ?? '',
      ),
    };
  });

const isHidden = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((target) => document.querySelector<HTMLElement>(target)?.hidden === true, selector);

const isFocused = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((target) => document.activeElement === document.querySelector(target), selector);

const waitConfirmOpen = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.querySelector<HTMLElement>('#pp-confirm')?.hidden === false);

const readOrNull = async <Value>(read: () => Promise<Value>): Promise<Value | null> => {
  try {
    return await read();
  } catch {
    return null;
  }
};

const delay = (): Promise<void> =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 50);
  });

const pollOnce = async <Value>(
  read: () => Promise<Value>,
  done: (value: Value) => boolean,
): Promise<Value | undefined> => {
  const value = await readOrNull(read);
  return value !== null && done(value) ? value : undefined;
};

const waitForState = async <Value>(
  read: () => Promise<Value>,
  done: (value: Value) => boolean,
): Promise<Value> => {
  const deadline = Date.now() + 8000;
  for (;;) {
    const value = await pollOnce(read, done);
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error('Timed out waiting for the reader path');
    await delay();
  }
};

const installSaveCapture = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob: Blob): string => {
      void blob
        .text()
        .then((text) => {
          localStorage.setItem('capture:saved-progress', text);
        })
        .catch(() => undefined);
      return original(blob);
    };
    HTMLAnchorElement.prototype.click = () => undefined;
  });

const tempFile = async (t: TestContext, name: string, content: string): Promise<string> => {
  const directory = await mkdtemp(join(tmpdir(), 'reader-progress-file-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, name);
  await writeFile(path, content, 'utf8');
  return path;
};

const uploadProgress = async (page: Page, path: string): Promise<void> => {
  const input = await page.$('input#pp-file');
  assert.ok(input, 'the progress file input is in the panel');
  await input.uploadFile(path);
};

const openCleanMap = async (page: Page, origin: string): Promise<PanelState> => {
  await page.goto(`${origin}/en/guides/index.html`, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload({ waitUntil: 'load' });
  return waitForState(
    () => readPanel(page),
    (state) => state.actionsShown,
  );
};

const walkLesson = async (
  page: Page,
  origin: string,
): Promise<{ continued: ContinueState; marked: PanelState }> => {
  await page.goto(`${origin}/en/guides/s1-git.html`, { waitUntil: 'load' });
  const total = await page.$$eval('button.check__toggle', (buttons) => {
    for (const button of buttons) button.click();
    return buttons.length;
  });
  assert.ok(total > 0, 'the lesson has a self-check');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('button.check__toggle')].every(
      (toggle) => toggle.getAttribute('aria-checked') === 'true',
    ),
  );
  assert.equal(
    await page.$eval('.check__marks', (node) => node.textContent.trim()),
    'Progress is kept only in this browser.',
  );
  await page.evaluate(() => {
    document.getElementById('step-02')?.scrollIntoView();
  });
  await page.waitForFunction(
    () =>
      document.querySelector('#step-toc a[aria-current="location"]')?.getAttribute('href') ===
      '#step-02',
  );
  await page.evaluate(() => {
    history.back();
  });
  const continued = await waitForState(
    () => readContinue(page),
    (state) => state.label === 'Continue' && state.caption.startsWith('Step 1'),
  );
  const marked = await waitForState(
    () => readPanel(page),
    (state) => state.passed.includes('1'),
  );
  return { continued, marked };
};

const checkLandingAndIntent = async (page: Page, origin: string): Promise<void> => {
  await page.goto(`${origin}/en/index.html`, { waitUntil: 'load' });
  assert.deepEqual(await readContinue(page), {
    label: 'Continue',
    caption: 'Step 1 · Requirements in Git, section 2',
    href: './guides/s1-git.html#step-02',
    next: 'Next: Step 2 · Review and agree on requirements',
    nextHref: './guides/s2-review.html',
  });
  await page.goto(`${origin}/en/guides/intent.html`, { waitUntil: 'load' });
  assert.deepEqual(await readContinue(page), START_ON_MAP);
};

const saveProgressFile = async (page: Page, origin: string): Promise<string> => {
  await page.goto(`${origin}/en/guides/index.html`, { waitUntil: 'load' });
  await waitForState(
    () => readPanel(page),
    (state) => state.summary.startsWith('1 of 10'),
  );
  await installSaveCapture(page);
  await page.click('#pp-save');
  const saved = await waitForState(
    () => page.evaluate(() => localStorage.getItem('capture:saved-progress')),
    (value) => value !== null,
  );
  assert.ok(saved, 'the save action produced a progress file text');
  assert.ok(saved.includes('"format":"ai-pdlc-learning-progress"'), 'the saved format');
  assert.ok(saved.includes('"anchor":"step-02"'), 'the saved place section');
  for (const check of LESSON_CHECKS['1'] ?? []) assert.ok(saved.includes(check), check);
  return saved;
};

const clearProgress = async (page: Page): Promise<PanelState> => {
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, seconds: { '1': 120 } }));
  }, READING_KEY);
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs += 1;
    void dialog.dismiss().catch(() => undefined);
  });
  await page.click('#pp-clear');
  await waitConfirmOpen(page);
  assert.equal(
    await page.$eval('#pp-message', (node) => node.textContent.trim()),
    'Clear progress?',
  );
  assert.equal(await isFocused(page, '#pp-confirm'), true, 'the confirmation button takes focus');
  await page.click('#pp-cancel');
  assert.equal(await isHidden(page, '#pp-confirm'), true, 'Cancel closes the confirmation');
  assert.equal(await isFocused(page, '#pp-clear'), true, 'Cancel returns focus to Clear progress');
  await page.click('#pp-clear');
  await waitConfirmOpen(page);
  await page.keyboard.press('Escape');
  assert.equal(await isHidden(page, '#pp-confirm'), true, 'Escape closes the confirmation');
  assert.equal(await isFocused(page, '#pp-clear'), true, 'Escape returns focus to Clear progress');
  await page.click('#pp-clear');
  await waitConfirmOpen(page);
  await page.click('#pp-confirm');
  const cleared = await waitForState(
    () => readPanel(page),
    (state) => state.summary === '0 of 10 required steps passed.',
  );
  assert.deepEqual(cleared.passed, []);
  assert.equal(cleared.message, 'Progress cleared');
  assert.equal(
    await isFocused(page, '#pp-clear'),
    true,
    'clearing returns focus to Clear progress',
  );
  assert.equal(dialogs, 0, 'no browser dialog asks about clearing');
  assert.equal(
    await page.evaluate((key) => localStorage.getItem(key), READING_KEY),
    '{"version":1,"seconds":{"1":120}}',
  );
  assert.deepEqual(await readContinue(page), START_ON_MAP);
  return cleared;
};

const importFiles = async (page: Page, t: TestContext, saved: string): Promise<void> => {
  const goodPath = await tempFile(t, 'progress.json', saved);
  await uploadProgress(page, goodPath);
  const loaded = await waitForState(
    () => readPanel(page),
    (state) => state.summary === '1 of 10 required steps passed.' && state.passed.includes('1'),
  );
  assert.equal(loaded.message, 'Added 5 progress items');
  assert.deepEqual(await readContinue(page), CONTINUE_ON_MAP);
  const badPath = await tempFile(t, 'bad.json', '{');
  await uploadProgress(page, badPath);
  const bad = await waitForState(
    () => readPanel(page),
    (state) => state.message.includes('not a course progress file'),
  );
  assert.equal(bad.message, fileFailure('not-json'));
  assert.equal(bad.summary, '1 of 10 required steps passed.');
  assert.deepEqual(bad.passed, ['1']);
  assert.equal((await readContinue(page)).caption, 'Step 1 · Requirements in Git, section 2');
};

const checkSecondTab = async (page: Page, origin: string): Promise<void> => {
  const other = await page.browserContext().newPage();
  await other.goto(`${origin}/en/guides/index.html`, { waitUntil: 'load' });
  const marks = {
    '1': LESSON_CHECKS['1'] ?? [],
    '2': LESSON_CHECKS['2'] ?? [],
  };
  await other.evaluate(
    (key, value) => {
      localStorage.setItem(key, value);
    },
    PROGRESS_KEY,
    JSON.stringify({ version: 1, marks }),
  );
  const two = await waitForState(
    () => readPanel(page),
    (state) => state.summary === '2 of 10 required steps passed.',
  );
  assert.deepEqual([...two.passed].sort(), ['1', '2']);
  await other.close();
};

const checkBlockedStorage = async (page: Page, origin: string): Promise<void> => {
  const blocked = await page.browserContext().newPage();
  await blocked.evaluateOnNewDocument(() => {
    const fail = (): never => {
      throw new DOMException('blocked', 'SecurityError');
    };
    Storage.prototype.getItem = fail;
    Storage.prototype.setItem = fail;
    Storage.prototype.removeItem = fail;
  });
  await blocked.goto(`${origin}/en/guides/index.html`, { waitUntil: 'load' });
  const blockedPanel = await waitForState(
    () => readPanel(blocked),
    (state) => state.message.includes('does not allow saving'),
  );
  assert.equal(blockedPanel.message, storageNotice('blocked'));
  assert.equal(blockedPanel.actionsShown, true);
  await blocked.close();
};

await test('the reader path continues from the map, saves, clears, loads and follows another tab', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'reader-path-');
  await page.setViewport({ width: 1440, height: 900 });
  const cleanPanel = await openCleanMap(page, origin);
  assert.deepEqual(await readContinue(page), START_ON_MAP);
  assert.equal(cleanPanel.summary, '0 of 10 required steps passed.');
  assert.match(cleanPanel.video, /^Video: 0 min in passed lessons, \d+ min left\.$/u);
  assert.deepEqual(cleanPanel.passed, []);
  const { continued, marked } = await walkLesson(page, origin);
  assert.deepEqual(continued, CONTINUE_ON_MAP);
  assert.equal(marked.summary, '1 of 10 required steps passed.');
  assert.match(marked.video, /^Video: \d+ min in passed lessons, \d+ min left\.$/u);
  await checkLandingAndIntent(page, origin);
  const saved = await saveProgressFile(page, origin);
  await clearProgress(page);
  await importFiles(page, t, saved);
  await checkSecondTab(page, origin);
  await checkBlockedStorage(page, origin);
});
