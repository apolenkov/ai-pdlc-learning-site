import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LESSON_CHECKS,
  type Progress,
  PROGRESS_KEY,
  READING_KEY,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import { serializeProgressFile } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-file.ts';
import {
  fileFailure,
  importMessage,
  mountProgressPanel,
  progressSummary,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-panel.ts';
import type { StorageArea } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-store.ts';
import { storageNotice } from '../../../../docs/pages/sdlc-development/route-strip/progress/storage-notice.ts';
import { stepsOfPart } from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { importRussianEdition } from '../../../i18n/edition/hooks.ts';
import { memoryStorage, useWindowEvents } from './progress-test-support.ts';

const withMarks = (...lessons: readonly string[]): Progress => ({
  version: 1,
  marks: Object.fromEntries(
    lessons.map((lesson) => [lesson, [...(LESSON_CHECKS[lesson] ?? [])]] as const),
  ),
});

await test('the summary counts the steps of its page, and either branch passes step 6', () => {
  const analysis = stepsOfPart('analysis');
  assert.equal(progressSummary(analysis, withMarks()), '0 of 6 steps passed');
  assert.equal(progressSummary(analysis, withMarks('1')), '1 of 6 steps passed');
  assert.equal(progressSummary(analysis, withMarks('1', '4-new')), '2 of 6 steps passed');
  assert.equal(
    progressSummary(analysis, withMarks('1', '4-new', '4-legacy')),
    '2 of 6 steps passed',
    'both branches are one step',
  );
  assert.equal(progressSummary(analysis, withMarks('0', 'i1', 'delivery')), '0 of 6 steps passed');
  assert.equal(progressSummary(stepsOfPart('intent'), withMarks('i1')), '1 of 4 steps passed');
});

await test('the file result names mark and skip counts and each error has plain words', () => {
  assert.equal(importMessage(12, 2), 'Added 12 progress items; 2 unknown items skipped');
  assert.equal(importMessage(1, 0), 'Added 1 progress item');
  assert.equal(importMessage(5, 1), 'Added 5 progress items; 1 unknown item skipped');
  const reasons = [
    'too-large',
    'not-json',
    'wrong-format',
    'wrong-version',
    'wrong-shape',
    'bad-name',
  ] as const;
  const messages = reasons.map((reason) => fileFailure(reason));
  assert.equal(new Set(messages).size, reasons.length);
  assert.equal(
    fileFailure('not-json'),
    'This is not a course progress file: the text is not valid JSON. Choose a file saved with “Save to a file”.',
  );
  for (const message of messages) assert.match(message, /[.!] .+\.$/u);
});

await test('the Russian edition translates the summary, the file result and the errors', async () => {
  const page = (name: string): string =>
    new URL(`../../../../docs/pages/sdlc-development/route-strip/${name}`, import.meta.url).href;
  const russian = await importRussianEdition<{
    progressSummary: typeof progressSummary;
    importMessage: typeof importMessage;
    fileFailure: typeof fileFailure;
  }>(page('progress/progress-panel.ts'));
  assert.equal(
    russian.progressSummary(stepsOfPart('analysis'), withMarks('1')),
    'Пройдено 1 из 6 шагов',
  );
  assert.equal(
    russian.importMessage(12, 2),
    'Добавлено 12 пунктов прогресса; 2 незнакомых пункта пропущено',
  );
  assert.equal(russian.importMessage(1, 0), 'Добавлен 1 пункт прогресса');
  for (const [count, form] of [
    [2, 'Добавлено 2 пункта прогресса'],
    [5, 'Добавлено 5 пунктов прогресса'],
    [21, 'Добавлен 21 пункт прогресса'],
    [22, 'Добавлено 22 пункта прогресса'],
  ] as const)
    assert.equal(russian.importMessage(count, 0), form, String(count));
  assert.equal(
    russian.fileFailure('not-json'),
    'Это не файл прогресса курса: текст не является корректным JSON. Выберите файл, сохранённый кнопкой «Сохранить в файл».',
  );
});

type FakeListener = (event: { key?: string }) => void;

interface FakeElement {
  hidden: boolean;
  textContent: string;
  value: string;
  files?: readonly { text: () => Promise<string> }[];
  href?: string;
  download?: string;
  addEventListener(type: string, listener: FakeListener): void;
  dispatch(type: string, event?: { key?: string }): void;
  click(): void;
  focus(): void;
  remove(): void;
}

const createPanelDocument = () => {
  let activeElement: FakeElement | null = null;
  const keydownListeners: FakeListener[] = [];
  const links: FakeElement[] = [];
  const makeElement = (hidden = false): FakeElement => {
    const listeners = new Map<string, FakeListener[]>();
    const element: FakeElement = {
      hidden,
      textContent: '',
      value: '',
      addEventListener: (type, listener) => {
        const list = listeners.get(type) ?? [];
        list.push(listener);
        listeners.set(type, list);
      },
      dispatch: (type, event = {}) => {
        for (const listener of listeners.get(type) ?? []) listener(event);
      },
      click: () => {
        for (const listener of listeners.get('click') ?? []) listener({});
      },
      focus: () => {
        activeElement = element;
      },
      remove: () => undefined,
    };
    return element;
  };
  const elements = new Map<string, FakeElement>([
    ['#pp-steps', makeElement()],
    ['#pp-actions', makeElement(true)],
    ['#pp-save', makeElement()],
    ['#pp-load', makeElement()],
    ['#pp-file', makeElement(true)],
    ['#pp-clear', makeElement()],
    ['#pp-confirm', makeElement(true)],
    ['#pp-cancel', makeElement(true)],
    ['#pp-message', makeElement()],
  ]);
  const doc = {
    get activeElement() {
      return activeElement;
    },
    body: {
      dataset: { course: 'analysis' },
      append: () => undefined,
    },
    querySelector: (selector: string) =>
      selector === '#progress-panel' ? {} : (elements.get(selector) ?? null),
    createElement: (tag: string) => {
      if (tag !== 'a') return makeElement();
      const link = makeElement();
      links.push(link);
      return link;
    },
    addEventListener: (type: string, listener: FakeListener) => {
      if (type === 'keydown') keydownListeners.push(listener);
    },
    press: (key: string) => {
      for (const listener of keydownListeners) listener({ key });
    },
  };
  const at = (selector: string): FakeElement => {
    const element = elements.get(selector);
    if (!element) throw new Error(`missing element ${selector}`);
    return element;
  };
  return { doc, at, links };
};

const validProgressFile = (): string => {
  const checks = LESSON_CHECKS['1'] ?? [];
  return serializeProgressFile(
    {
      version: 1,
      marks: { '1': [...checks] },
      place: { stage: '1', at: 10, section: { anchor: 'step-02', number: 2 } },
    },
    { version: 1, seconds: { '1': 120 } },
    0,
  );
};

const failingWrites = (base: StorageArea): StorageArea => ({
  get length() {
    return base.length;
  },
  key: (index) => base.key(index),
  getItem: (key) => base.getItem(key),
  setItem: () => {
    throw new Error('QuotaExceeded');
  },
  removeItem: (key) => {
    base.removeItem(key);
  },
});

const blockedStore: StorageArea = {
  length: 0,
  key: () => null,
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('SecurityError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

await test('a mounted panel reports blocked storage on load, save and file import', async (t) => {
  useWindowEvents(t);
  const { doc, at, links } = createPanelDocument();
  Reflect.apply(mountProgressPanel, undefined, [doc, { store: blockedStore }]);
  assert.equal(at('#pp-actions').hidden, false);
  assert.equal(at('#pp-message').textContent, storageNotice('blocked'));
  assert.equal(at('#pp-steps').textContent, '0 of 6 steps passed');
  at('#pp-save').click();
  assert.equal(links.length, 0, 'a closed store downloads no empty file');
  const file = at('#pp-file');
  file.files = [{ text: () => Promise.resolve(validProgressFile()) }];
  file.dispatch('change');
  await settle();
  assert.equal(at('#pp-message').textContent, storageNotice('blocked'));
  assert.equal(at('#pp-steps').textContent, '0 of 6 steps passed');
  assert.equal(at('#pp-message').textContent.includes('Added'), false);
});

await test('a mounted panel reports a full store without claiming the file was added', async (t) => {
  useWindowEvents(t);
  const base = memoryStorage();
  const { doc, at } = createPanelDocument();
  Reflect.apply(mountProgressPanel, undefined, [doc, { store: failingWrites(base) }]);
  assert.equal(at('#pp-message').textContent, '');
  const file = at('#pp-file');
  file.files = [{ text: () => Promise.resolve(validProgressFile()) }];
  file.dispatch('change');
  await settle();
  assert.equal(at('#pp-message').textContent, storageNotice('full'));
  assert.equal(at('#pp-steps').textContent, '0 of 6 steps passed');
  assert.equal(base.getItem(PROGRESS_KEY), null);
  assert.equal(base.getItem(READING_KEY), null);
});

await test('a mounted panel never writes over a newer reading key and reports it', async (t) => {
  useWindowEvents(t);
  const progressRaw = JSON.stringify({
    version: 1,
    marks: { '1': LESSON_CHECKS['1'] ?? [] },
  });
  const readingRaw = '{"version":2,"seconds":{"1":5}}';
  const store = memoryStorage({ [PROGRESS_KEY]: progressRaw, [READING_KEY]: readingRaw });
  const { doc, at, links } = createPanelDocument();
  Reflect.apply(mountProgressPanel, undefined, [doc, { store }]);
  assert.equal(at('#pp-message').textContent, storageNotice('newer'));
  at('#pp-save').click();
  assert.equal(links.length, 0, 'a newer version is not exported as an empty file');
  const file = at('#pp-file');
  file.files = [{ text: () => Promise.resolve(validProgressFile()) }];
  file.dispatch('change');
  await settle();
  assert.equal(at('#pp-message').textContent, storageNotice('newer'));
  assert.equal(store.getItem(PROGRESS_KEY), progressRaw);
  assert.equal(store.getItem(READING_KEY), readingRaw);
  assert.equal(at('#pp-steps').textContent, '1 of 6 steps passed');
});

await test('a mounted panel imports a good file, keeps time on reset and confirms with Cancel or Escape', async (t) => {
  useWindowEvents(t);
  const store = memoryStorage();
  const { doc, at } = createPanelDocument();
  Reflect.apply(mountProgressPanel, undefined, [doc, { store }]);
  assert.equal(at('#pp-actions').hidden, false);
  const file = at('#pp-file');
  file.files = [{ text: () => Promise.resolve(validProgressFile()) }];
  file.dispatch('change');
  await settle();
  assert.equal(at('#pp-message').textContent, importMessage((LESSON_CHECKS['1'] ?? []).length, 0));
  assert.equal(at('#pp-steps').textContent, '1 of 6 steps passed');
  const reading = store.getItem(READING_KEY);
  assert.equal(reading, '{"version":1,"seconds":{"1":120}}');

  at('#pp-clear').click();
  assert.equal(at('#pp-confirm').hidden, false);
  assert.equal(at('#pp-cancel').hidden, false);
  assert.equal(at('#pp-message').textContent, 'Clear progress?');
  assert.equal(doc.activeElement, at('#pp-confirm'));
  at('#pp-cancel').click();
  assert.equal(at('#pp-confirm').hidden, true);
  assert.equal(at('#pp-cancel').hidden, true);
  assert.equal(at('#pp-message').textContent, '');
  assert.equal(doc.activeElement, at('#pp-clear'));

  at('#pp-clear').click();
  doc.press('Escape');
  assert.equal(at('#pp-confirm').hidden, true);
  assert.equal(at('#pp-message').textContent, '');
  assert.equal(doc.activeElement, at('#pp-clear'));

  at('#pp-clear').click();
  at('#pp-confirm').click();
  assert.equal(at('#pp-message').textContent, 'Progress cleared');
  assert.equal(at('#pp-steps').textContent, '0 of 6 steps passed');
  assert.equal(store.getItem(PROGRESS_KEY), null);
  assert.equal(store.getItem(READING_KEY), reading);
  assert.equal(doc.activeElement, at('#pp-clear'));
});
