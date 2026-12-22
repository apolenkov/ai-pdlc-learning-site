import { type TestContext } from 'node:test';
import { mountStrip } from '../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { memoryStorage } from './progress-test-support.ts';
import type { StorageArea } from '../../../docs/pages/sdlc-development/route-strip/progress-store.ts';

type Options = {
  onMap?: boolean;
  course?: 'analysis' | 'intent';
  toc?: boolean;
  prerender?: boolean;
  storage?: StorageArea;
};

const makeClasses = () => {
  const names = new Set<string>();
  return {
    add: (...values: string[]) => values.forEach((value) => names.add(value)),
    remove: (...values: string[]) => values.forEach((value) => names.delete(value)),
    contains: (value: string) => names.has(value),
    toggle(value: string, force = !names.has(value)) {
      if (force) names.add(value);
      else names.delete(value);
      return force;
    },
  };
};

const replaceGlobal = (t: TestContext, name: string, descriptor: PropertyDescriptor) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, ...descriptor });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, name, previous)
      : Reflect.deleteProperty(globalThis, name),
  );
};

const completedFrom = (html: string) => ({
  text: /<span class="course-route__completed"[^>]*>([^<]*)</u.exec(html)?.[1] ?? '',
  count: /data-completed="(\d+)"/u.exec(html)?.[1] ?? '',
});

const trackStorage = (storage: StorageArea) => {
  let writes = 0;
  const originalSet = storage.setItem.bind(storage);
  const tracked: StorageArea = {
    get length() {
      return storage.length;
    },
    key: (index) => storage.key(index),
    getItem: (key) => storage.getItem(key),
    setItem: (key, value) => {
      writes += 1;
      originalSet(key, value);
    },
    removeItem: (key) => storage.removeItem(key),
  };
  return { tracked, writes: () => writes };
};

const createStrip = (options: Options) => {
  const tocButton = {
    removed: false,
    remove() {
      this.removed = true;
    },
  };
  let tocPresent = options.toc ?? true;
  let html =
    options.prerender === false
      ? ''
      : '<button class="course-route__toc"></button><span class="course-route__completed" data-completed="1">N of 4 completed</span>';
  let redraws = 0;
  const completed = {
    dataset: { completed: options.prerender === false ? '' : '1' },
    textContent: options.prerender === false ? '' : 'N of 4 completed',
  };
  const strip = {
    hidden: false,
    classList: makeClasses(),
    querySelector: (selector: string) => {
      if (selector === '.course-route__toc')
        return tocPresent && !tocButton.removed ? tocButton : null;
      if (selector === '.course-route__completed') return completed;
      return null;
    },
    querySelectorAll: (selector: string) =>
      selector === '.course-route__completed' ? [completed] : [],
    insertAdjacentHTML: (_position: string, markup: string) => {
      tocPresent = /course-route__toc/u.test(markup);
      tocButton.removed = false;
      const parsed = completedFrom(markup);
      completed.textContent = parsed.text;
      completed.dataset.completed = parsed.count;
      html = markup;
    },
  };
  Object.defineProperty(strip, 'innerHTML', {
    get: () => html,
    set: (value: string) => {
      redraws += 1;
      html = value;
      tocPresent = /course-route__toc/u.test(value);
      tocButton.removed = false;
      const parsed = completedFrom(value);
      completed.textContent = parsed.text;
      completed.dataset.completed = parsed.count;
    },
  });
  return { strip, completed, tocButton, redraws: () => redraws };
};

const createDocument = (
  onMap: boolean,
  options: Options,
  ElementStub: new () => EventTarget,
  nav: unknown,
  tocButton: { removed: boolean },
) => {
  const toc = { id: 'step-toc' };
  const pageHasToc = options.toc ?? true;
  return {
    body: {
      dataset: {
        ...(onMap ? {} : { stage: '1' }),
        ...(options.course === 'intent' ? { course: 'intent' } : {}),
      },
    },
    documentElement: { classList: makeClasses(), clientHeight: 900 },
    activeElement: null as unknown,
    createElement: (tag: string) => {
      if (tag !== 'template') return new ElementStub();
      let templateHtml = '';
      const first = new ElementStub();
      Object.defineProperty(first, 'innerHTML', {
        get: () => templateHtml,
        configurable: true,
      });
      return {
        set innerHTML(value: string) {
          templateHtml = value;
        },
        content: { firstElementChild: first },
      };
    },
    getElementById: (id: string) =>
      id === 'course-map'
        ? onMap
          ? {}
          : null
        : id === 'step-toc'
          ? pageHasToc
            ? toc
            : null
          : null,
    querySelector: (selector: string) => (selector === '[data-global-nav]' ? nav : null),
    querySelectorAll: () => [],
    tocButton,
  };
};

const legacyFields = () => ({
  intersections: [] as {
    targets: object[];
    notify: (
      entries: {
        target: object;
        isIntersecting: boolean;
        boundingClientRect: { top: number };
      }[],
    ) => void;
    margin?: string;
  }[],
  detail: { getBoundingClientRect: () => ({ top: 400, height: 200 }) },
  status: { href: '', textContent: '' },
  dots: [] as {
    dataset: { routeId: string };
    attributes: Map<string, string>;
    classList: ReturnType<typeof makeClasses>;
  }[],
  compact: { innerHTML: '' },
});

export const mountFixture = (t: TestContext, onMap = false, options: Options = {}) => {
  const { tracked, writes } = trackStorage(options.storage ?? memoryStorage());
  const events = new EventTarget();
  const { strip, completed, tocButton, redraws } = createStrip(options);
  class ElementStub extends EventTarget {
    classList = makeClasses();
    className = '';
  }
  Object.setPrototypeOf(strip, ElementStub.prototype);
  const parent = {
    querySelector: (selector: string) =>
      selector === ':scope > .course-route' && options.prerender !== false ? strip : null,
  };
  const nav = Object.assign(new ElementStub(), {
    parentElement: parent,
    nextElementSibling: options.prerender === false ? null : strip,
    insertAdjacentHTML: (position: string, markup: string) => {
      if (position === 'afterend') {
        strip.insertAdjacentHTML('beforeend', markup);
        nav.nextElementSibling = strip;
      }
    },
  });
  const created = createDocument(onMap, options, ElementStub, nav, tocButton);
  replaceGlobal(t, 'HTMLElement', { value: ElementStub });
  replaceGlobal(t, 'addEventListener', { value: events.addEventListener.bind(events) });
  replaceGlobal(t, 'localStorage', { value: tracked });
  Reflect.apply(mountStrip, undefined, [created]);
  return {
    ElementStub,
    nav,
    strip,
    root: created.documentElement,
    doc: created,
    events,
    tocButton,
    completed,
    ...legacyFields(),
    writes,
    redraws,
    fire: (type: string) => events.dispatchEvent(new Event(type)),
    tocVisible: () => strip.querySelector('.course-route__toc') !== null,
  };
};
