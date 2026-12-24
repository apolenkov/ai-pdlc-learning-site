import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  baseOf,
  continueHref,
  continueLabel,
  continueNote,
  mountContinue,
  nextTargetFor,
  nextText,
  resolvePlace,
  resumePlace,
} from '../../../../docs/pages/sdlc-development/route-strip/continue.ts';
import type { RouteStep } from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  LESSON_CHECKS,
  type Place,
  type Progress,
  PROGRESS_KEY,
} from '../../../../docs/pages/sdlc-development/route-strip/progress/progress.ts';
import type { StorageArea } from '../../../../docs/pages/sdlc-development/route-strip/progress/progress-store.ts';
import {
  STEPS,
  STEPS_INTENT,
  stepsOfPart,
} from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { importRussianEdition } from '../../../i18n/edition/hooks.ts';
import { memoryStorage, useWindowEvents } from './progress-test-support.ts';

const stepOf = (steps: readonly RouteStep[], id: string): RouteStep => {
  const step = steps.find((entry) => entry.id === id);
  assert.ok(step, id);
  return step;
};

const placeAt = (stage: string, section?: Place['section']): Place => ({
  stage,
  at: 10,
  ...(section ? { section } : {}),
});

await test('a place resolves only on the page of its own part; the landing takes the latest of any', () => {
  const analysis = resolvePlace(placeAt('1'), 'analysis');
  assert.ok(analysis);
  assert.equal(analysis.step.id, '1');
  assert.deepEqual(analysis.steps, stepsOfPart('analysis'));
  for (const other of ['i1', '0a', 'delivery'])
    assert.equal(resolvePlace(placeAt(other), 'analysis'), undefined, other);
  assert.equal(resolvePlace(placeAt('0a'), 'preparation')?.step.id, '0a');
  assert.equal(resolvePlace(placeAt('1'), 'preparation'), undefined);
  const intent = resolvePlace(placeAt('i4'), 'intent');
  assert.ok(intent);
  assert.equal(intent.step.id, 'i4');
  assert.deepEqual(intent.steps, stepsOfPart('intent'));
  for (const other of ['1', '0a'])
    assert.equal(resolvePlace(placeAt(other), 'intent'), undefined, other);
  assert.equal(resolvePlace(placeAt('i1'), 'latest')?.steps, STEPS_INTENT);
  assert.equal(resolvePlace(placeAt('1'), 'latest')?.steps, STEPS);
  assert.equal(resolvePlace(placeAt('0a'), 'latest')?.steps, STEPS);
  assert.equal(resolvePlace(undefined, 'latest'), undefined);
  assert.equal(resolvePlace(placeAt('unknown'), 'latest'), undefined);
});

await test('the continue label names the step and its section, and the href keeps the page base', () => {
  const step = stepOf(STEPS, '3');
  const section = { anchor: 'step-02', number: 2 };
  assert.equal(continueLabel(step), 'Continue: Step\u00a03\u00a0· Change with OpenSpec');
  assert.equal(
    continueLabel(step, section),
    'Continue: Step\u00a03\u00a0· Change with OpenSpec, section 2',
  );
  assert.equal(
    continueLabel(step, { anchor: 'lesson-check', number: 4 }),
    'Continue: Step\u00a03\u00a0· Change with OpenSpec, self-check',
  );
  assert.equal(continueNote(step), 'Step\u00a03\u00a0· Change with OpenSpec');
  assert.equal(continueNote(step, section), 'Step\u00a03\u00a0· Change with OpenSpec, section 2');
  assert.equal(
    continueNote(step, { anchor: 'lesson-check', number: 4 }),
    'Step\u00a03\u00a0· Change with OpenSpec, self-check',
  );
  assert.equal(continueHref(step, '', section), 's3-openspec.html#step-02');
  assert.equal(continueHref(step, './guides/', undefined), './guides/s3-openspec.html');
  assert.equal(baseOf('./guides/p1-zachem.html'), './guides/');
  assert.equal(baseOf('p1-zachem.html'), '');
  assert.equal(baseOf('folder/lesson.html'), 'folder/');
});

await test('the Russian edition builds the continue label and href from its own route data', async () => {
  const page = (name: string): string =>
    new URL(`../../../../docs/pages/sdlc-development/route-strip/${name}`, import.meta.url).href;
  const russian = await importRussianEdition<{
    continueLabel: typeof continueLabel;
    continueHref: typeof continueHref;
    continueNote: typeof continueNote;
    resolvePlace: typeof resolvePlace;
  }>(page('continue.ts'));
  const steps = await importRussianEdition<{ STEPS: readonly RouteStep[] }>(page('steps.ts'));
  const step = steps.STEPS.find((entry) => entry.id === '3');
  assert.ok(step);
  const section = { anchor: 'step-02', number: 2 };
  assert.match(
    russian.continueLabel(step, section),
    /^Продолжить: Шаг\u00a03\u00a0· .+, раздел 2$/u,
  );
  assert.match(
    russian.continueLabel(step, { anchor: 'lesson-check', number: 4 }),
    /^Продолжить: Шаг\u00a03\u00a0· .+, самопроверка$/u,
  );
  assert.match(russian.continueNote(step, section), /^Шаг\u00a03\u00a0· .+, раздел 2$/u);
  assert.match(
    russian.continueNote(step, { anchor: 'lesson-check', number: 4 }),
    /^Шаг\u00a03\u00a0· .+, самопроверка$/u,
  );
  assert.equal(russian.continueHref(step, '', section), 's3-openspec.html#step-02');
  assert.equal(russian.resolvePlace(placeAt('i4'), 'analysis'), undefined);
});

await test('the next link appears only after the lesson is passed and follows the one route path', () => {
  const three = stepOf(STEPS, '3');
  assert.equal(nextTargetFor(three, STEPS, new Set()), undefined);
  const passed = nextTargetFor(three, STEPS, new Set(['3']));
  assert.ok(passed);
  assert.equal(passed.href, 's4-team.html');
  assert.equal(nextText(passed), 'Next: Step\u00a04\u00a0· Product team');
  const end = nextTargetFor(stepOf(STEPS, 'observation'), STEPS, new Set(['observation']));
  assert.ok(end);
  assert.equal(end.href, '../index.html#sdlc');
  assert.equal(nextText(end), 'Next: Stage map');
  const intentEnd = nextTargetFor(stepOf(STEPS_INTENT, 'i4'), STEPS_INTENT, new Set(['i4']));
  assert.ok(intentEnd);
  assert.equal(intentEnd.href, 's1-git.html');
  assert.equal(nextText(intentEnd), 'Next: Step\u00a01\u00a0· Requirements in Git');
});

const progressWith = (passed: readonly string[], place?: Place): Progress => ({
  version: 1,
  marks: Object.fromEntries(passed.map((id) => [id, [...(LESSON_CHECKS[id] ?? [])]] as const)),
  ...(place ? { place } : {}),
});

await test('after step 5 the home page and the analysis page lead to the same lesson', () => {
  const five = ['1', '2', '3', '4-team', '3-star'];
  const fromHome = nextTargetFor(stepOf(STEPS, '3-star'), STEPS, new Set(five));
  const onAnalysis = resumePlace(progressWith(five, placeAt('3-star')), 'analysis');
  assert.deepEqual([fromHome?.href, onAnalysis?.step.href], ['s4a-new.html', 's4a-new.html']);
  // With a branch passed both pages keep the last lesson and name the same lesson after it.
  for (const branch of ['4-new', '4-legacy']) {
    const passed = [...five, branch];
    for (const kind of ['latest', 'analysis'] as const) {
      const found = resumePlace(progressWith(passed, placeAt(branch)), kind);
      assert.ok(found, kind);
      const route = resolvePlace({ stage: branch, at: 0 }, 'latest')?.steps ?? [];
      const next = nextTargetFor(found.step, route, new Set(passed));
      assert.equal(next?.href, 'a1-architecture.html', `${branch} ${kind}`);
    }
  }
});

await test('a page of one part continues the open lesson, then the first of its own lessons not passed', () => {
  const resume = (
    kind: Parameters<typeof resumePlace>[1],
    passed: readonly string[],
    place?: Place,
  ): string | undefined => {
    const found = resumePlace(progressWith(passed, place), kind);
    return found && continueHref(found.step, '', found.section);
  };
  assert.equal(resume('analysis', []), undefined, 'a new reader starts');
  assert.equal(
    resume('analysis', ['0', 'i1'], placeAt('i2')),
    undefined,
    'other parts do not count',
  );
  assert.equal(
    resume('analysis', [], placeAt('2', { anchor: 'step-02', number: 2 })),
    's2-review.html#step-02',
  );
  assert.equal(resume('analysis', ['2'], placeAt('2')), 's3-openspec.html', 'the next one');
  assert.equal(resume('analysis', ['1'], placeAt('i2')), 's2-review.html', 'the first one left');
  assert.equal(
    resume('analysis', ['2', '3', '4-team', '3-star', '4-legacy'], placeAt('4-legacy')),
    's1-git.html',
    '6b passes step 6, so the skipped first step is left',
  );
  assert.equal(
    resume('analysis', ['1', '2', '3', '4-team', '3-star'], placeAt('3-star')),
    's4a-new.html',
  );
  const all = ['i1', 'i2', 'i3', 'i4'];
  assert.equal(resume('intent', all, placeAt('i4')), 'i4-accept.html', 'never another part');
  assert.equal(resume('preparation', ['0'], placeAt('0')), 'p2-git.html');
  assert.equal(resume('latest', ['1'], placeAt('1')), 's1-git.html', 'the landing keeps the place');
});

interface StubElement {
  textContent: string;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  remove(): void;
}

const createContinueDocument = (label = 'Start learning', href = 'p1-zachem.html') => {
  const attrs = new Map<string, string>([['href', href]]);
  const text = { textContent: label };
  let next: StubElement | null = null;
  let caption: StubElement | null = null;
  const stub = (): StubElement => {
    const own = new Map<string, string>();
    return {
      textContent: '',
      setAttribute: (name, value) => {
        own.set(name, value);
      },
      getAttribute: (name) => own.get(name) ?? null,
      remove: () => undefined,
    };
  };
  const anchor = {
    firstChild: text,
    get textContent() {
      return text.textContent;
    },
    setAttribute: (name: string, value: string) => {
      attrs.set(name, value);
    },
    getAttribute: (name: string) => attrs.get(name) ?? null,
    removeAttribute: (name: string) => {
      attrs.delete(name);
    },
  };
  const nextHost = {
    ownerDocument: undefined as unknown,
    querySelector: (selector: string) => {
      if (selector === 'a') return next;
      if (selector === '[data-continue-caption]') return caption;
      return null;
    },
    append: (node: StubElement) => {
      next = node;
    },
    prepend: (node: StubElement) => {
      caption = node;
    },
  };
  const doc = {
    body: { dataset: {} as Record<string, string> },
    querySelector: (selector: string) => {
      if (selector === '[data-continue]') return anchor;
      if (selector === '[data-continue-next]') return nextHost;
      return null;
    },
    getElementById: (id: string) => (id === 'course-map' ? {} : null),
    createElement: (tag: string) => {
      const element = stub();
      if (tag === 'span') {
        element.remove = () => {
          caption = null;
        };
      } else if (tag === 'a') {
        element.remove = () => {
          next = null;
        };
      } else throw new Error(`unexpected element ${tag}`);
      return element;
    },
  };
  nextHost.ownerDocument = doc;
  return { doc, anchor, nextHost };
};

const placeFor = (stage: string, anchor?: string): Place => ({
  stage,
  at: 10,
  ...(anchor ? { section: { anchor, number: 2 } } : {}),
});

const mountButton = (doc: object, store: StorageArea | null): void => {
  Reflect.apply(mountContinue, undefined, [doc, { store }]);
};

await test('mountContinue starts the course when storage is closed and keeps its default', (t) => {
  useWindowEvents(t);
  const { doc, anchor } = createContinueDocument();
  const closed: StorageArea = {
    length: 0,
    key: () => null,
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => undefined,
    removeItem: () => undefined,
  };
  mountButton(doc, closed);
  assert.equal(anchor.textContent, 'Start learning');
  assert.equal(anchor.getAttribute('href'), 'p1-zachem.html');
  assert.equal(anchor.getAttribute('aria-label'), null);
  mountButton(doc, null);
  assert.equal(anchor.textContent, 'Start learning');
  assert.equal(anchor.getAttribute('href'), 'p1-zachem.html');
});

await test('mountContinue continues a saved place while a full store still reads it', (t) => {
  useWindowEvents(t);
  const checks = LESSON_CHECKS['1'] ?? [];
  const base = memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: { '1': [...checks] },
      place: placeFor('1', 'step-02'),
    }),
  });
  let writes = 0;
  const full: StorageArea = {
    get length() {
      return base.length;
    },
    key: (index) => base.key(index),
    getItem: (key) => base.getItem(key),
    setItem: () => {
      writes += 1;
      throw new Error('QuotaExceeded');
    },
    removeItem: (key) => {
      base.removeItem(key);
    },
  };
  const { doc, anchor, nextHost } = createContinueDocument();
  mountButton(doc, full);
  assert.equal(anchor.textContent, 'Continue');
  assert.equal(
    anchor.getAttribute('aria-label'),
    'Continue: Step\u00a01\u00a0· Requirements in Git, section 2',
  );
  assert.equal(anchor.getAttribute('href'), 's1-git.html#step-02');
  assert.equal(
    nextHost.querySelector('[data-continue-caption]')?.textContent,
    'Step\u00a01\u00a0· Requirements in Git, section 2',
  );
  const next = nextHost.querySelector('a');
  assert.ok(next);
  assert.equal(next.textContent, 'Next: Step\u00a02\u00a0· Review and agree on requirements');
  assert.equal(next.getAttribute('href'), 's2-review.html');
  assert.equal(writes, 0);
});

await test('mountContinue shows the self-check label without a section number', (t) => {
  useWindowEvents(t);
  const store = memoryStorage({
    [PROGRESS_KEY]: JSON.stringify({
      version: 1,
      marks: {},
      place: placeFor('1', 'lesson-check'),
    }),
  });
  const { doc, anchor, nextHost } = createContinueDocument();
  mountButton(doc, store);
  assert.equal(anchor.textContent, 'Continue');
  assert.equal(
    anchor.getAttribute('aria-label'),
    'Continue: Step\u00a01\u00a0· Requirements in Git, self-check',
  );
  assert.equal(
    nextHost.querySelector('[data-continue-caption]')?.textContent,
    'Step\u00a01\u00a0· Requirements in Git, self-check',
  );
  assert.equal(anchor.getAttribute('href'), 's1-git.html#lesson-check');
});

await test('mountContinue does not read a newer stored place and leaves it unchanged', (t) => {
  useWindowEvents(t);
  const raw = JSON.stringify({
    version: 2,
    marks: { '1': LESSON_CHECKS['1'] ?? [] },
    place: placeFor('1', 'step-02'),
  });
  const store = memoryStorage({ [PROGRESS_KEY]: raw });
  const { doc, anchor, nextHost } = createContinueDocument();
  mountButton(doc, store);
  assert.equal(anchor.textContent, 'Start learning');
  assert.equal(anchor.getAttribute('href'), 'p1-zachem.html');
  assert.equal(anchor.getAttribute('aria-label'), null);
  assert.equal(nextHost.querySelector('a'), null);
  assert.equal(nextHost.querySelector('[data-continue-caption]'), null);
  assert.equal(store.getItem(PROGRESS_KEY), raw);
});

await test('mountContinue on a page of one part offers its own lesson and ignores a place in another part', (t) => {
  useWindowEvents(t);
  const saved = (stage: string) =>
    memoryStorage({
      [PROGRESS_KEY]: JSON.stringify({ version: 1, marks: {}, place: placeFor(stage) }),
    });
  const own = createContinueDocument('Start', 'i1-effect.html');
  own.doc.body.dataset.course = 'intent';
  mountButton(own.doc, saved('i3'));
  assert.equal(own.anchor.textContent, 'Continue');
  assert.equal(own.anchor.getAttribute('href'), 'i3-plan.html');
  const other = createContinueDocument('Start', 'i1-effect.html');
  other.doc.body.dataset.course = 'intent';
  mountButton(other.doc, saved('1'));
  assert.equal(other.anchor.textContent, 'Start');
  assert.equal(other.anchor.getAttribute('href'), 'i1-effect.html');
});
