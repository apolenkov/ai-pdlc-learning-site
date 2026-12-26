import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import type { TestContext } from 'node:test';
import { runInNewContext } from 'node:vm';

import { GUIDE_VIDEO_DIR, mediaUrl, sha256, type VideoSpec } from './guide-video.ts';
/** Bodies of every rule whose selector list contains `selector`; enough to read the focus rules of the player CSS. */
export const ruleBodies = (css: string, selector: string): string[] =>
  [...css.matchAll(/(^|\n)([^{}\n]+)\{([^}]*)\}/gu)].flatMap((match) => {
    const [, , selectors, body] = match;
    assert.ok(
      selectors !== undefined && body !== undefined,
      'every CSS rule match captures its selector list and body',
    );
    return selectors.split(',').some((part) => part.trim() === selector) ? [body] : [];
  });

export const mp4 = Buffer.from('fake mp4 bytes');

const VIDEO_MANIFEST_JSON = 'video-manifest.json';

/** Milliseconds inside a second, as the player compares cue clocks. */
const DOCUMENT_POSITION_FOLLOWING = 4;

interface MasterManifest {
  file: string;
  sha256: string;
  size: number;
  url: string;
  version: string;
  duration: number;
  master: { file: string; sha256: string; size: number };
}

/** Check the shared shape of a film manifest with a master pin. */
function assertMasterManifest(manifest: unknown): asserts manifest is MasterManifest {
  assert.ok(manifest !== null && typeof manifest === 'object');
  assert.ok('file' in manifest);
  assert.ok(typeof manifest.file === 'string');
  assert.ok('sha256' in manifest);
  assert.ok(typeof manifest.sha256 === 'string');
  assert.ok('size' in manifest);
  assert.ok(typeof manifest.size === 'number');
  assert.ok('url' in manifest);
  assert.ok(typeof manifest.url === 'string');
  assert.ok('version' in manifest);
  assert.ok(typeof manifest.version === 'string');
  assert.ok('duration' in manifest);
  assert.ok(typeof manifest.duration === 'number');
  assert.ok('master' in manifest);
  assert.ok(manifest.master !== null && typeof manifest.master === 'object');
  assert.ok('file' in manifest.master);
  assert.ok(typeof manifest.master.file === 'string');
  assert.ok('sha256' in manifest.master);
  assert.ok(typeof manifest.master.sha256 === 'string');
  assert.ok('size' in manifest.master);
  assert.ok(typeof manifest.master.size === 'number');
}

export const readMasterManifest = async (dir: string): Promise<MasterManifest> => {
  const manifest: unknown = JSON.parse(await readFile(resolve(dir, VIDEO_MANIFEST_JSON), 'utf8'));
  assertMasterManifest(manifest);
  return manifest;
};

/** Read the chapter list of a film and check every entry has numeric number and end. */
export const readFilmChapters = async (
  dir: string,
  base: string,
): Promise<{ n: number; end: number }[]> => {
  const chapters: unknown = JSON.parse(
    await readFile(resolve(dir, `${base}.chapters.json`), 'utf8'),
  );
  assert.ok(Array.isArray(chapters));
  assert.ok(
    chapters.every(
      (chapter: unknown): chapter is { n: number; end: number } =>
        chapter !== null &&
        typeof chapter === 'object' &&
        'n' in chapter &&
        typeof chapter.n === 'number' &&
        'end' in chapter &&
        typeof chapter.end === 'number',
    ),
  );
  return chapters;
};

/** Copy the tracked guide video sources (without mp4 files) into a fixture root. */
export const copyGuideAssets = async (root: string): Promise<void> => {
  await cp(resolve(GUIDE_VIDEO_DIR), join(root, GUIDE_VIDEO_DIR), {
    recursive: true,
    filter: (path) => !path.endsWith('.mp4'),
  });
};

/** Copied lesson video assets every rendered film page references. */
export const assertGuideVideoAssets = async (out: string, base: string): Promise<void> => {
  for (const name of [
    `${base}-720p.mp4`,
    `${base}.vtt`,
    `${base}-poster.jpg`,
    'guide-video.css',
    'guide-video.js',
  ])
    assert.ok((await readFile(join(out, 'guides/assets/video', name))).length > 0, name);
};

/**
 * A 1080p master is either in the media release (its URL) or lost before the Mac was handed over:
 * then the pin (file, sha256, size) stays, the URL goes and `lost` says why.
 */
export const assertMasterPin = (master: object): void => {
  const field = (key: string): unknown =>
    Object.hasOwn(master, key) ? Reflect.get(master, key) : undefined;
  const [file, sha, url, lost] = ['file', 'sha256', 'url', 'lost'].map(field);
  assert.ok(typeof file === 'string' && typeof sha === 'string', 'master pin: file and sha256');
  if (url === undefined) assert.match(String(lost), /^утерян до сдачи Mac/u, file);
  else {
    assert.equal(url, mediaUrl(file, sha), file);
    assert.equal(lost, undefined, file);
  }
};

/** Remove a throwaway root when its test ends. */
export const removeAfter = (t: TestContext, root: string): void => {
  t.after(() => rm(root, { recursive: true, force: true }));
};

/** The text of a page in the built site. */
export const readPage = (out: string, file: string): Promise<string> =>
  readFile(join(out, file), 'utf8');

/** A throwaway repo root with one built guide page that can host a film. */
export const pageFixture = async (
  file: string,
): Promise<{ root: string; out: string; page: string }> => {
  const root = await mkdtemp(join(tmpdir(), 'guide-video-'));
  const out = join(root, 'out');
  await mkdir(join(out, 'guides'), { recursive: true });
  const page = '<html><head></head><body><main id="guide-content"></main></body></html>';
  await writeFile(join(out, file), page);
  return { root, out, page };
};

/** A throwaway repo root with the tracked video files and a built block-0a page. */
export const fixture = async (
  withVideo: boolean,
): Promise<{ root: string; out: string; page: string }> => {
  const { root, out, page } = await pageFixture('guides/p2-git.html');
  await copyGuideAssets(root);
  await writeFile(
    join(root, GUIDE_VIDEO_DIR, VIDEO_MANIFEST_JSON),
    JSON.stringify({
      file: 'block-0a.mp4',
      sha256: sha256(mp4),
      size: mp4.length,
      url: 'https://media.example.invalid/block-0a.mp4',
    }),
  );
  if (withVideo) await writeFile(join(root, GUIDE_VIDEO_DIR, 'block-0a.mp4'), mp4);
  return { root, out, page };
};

/**
 * A throwaway repo root for a film with its own block folder: the tracked captions, chapters and
 * poster, a manifest with the fake mp4 and the built page that hosts the film.
 */
export const partFilmFixture = async (
  spec: VideoSpec,
  file: string,
  withVideo: boolean,
): Promise<{ root: string; out: string; page: string }> => {
  const { root, out, page } = await pageFixture(file);
  await copyGuideAssets(root);
  const dir = dirname(spec.manifest);
  const block = basename(dir);
  await mkdir(join(root, dir), { recursive: true });
  for (const name of [`${block}.vtt`, `${block}.chapters.json`, `${block}-poster.jpg`])
    await cp(resolve(dir, name), join(root, dir, name));
  const video = `${block}-720p.mp4`;
  await writeFile(
    join(root, spec.manifest),
    JSON.stringify({
      file: video,
      sha256: sha256(mp4),
      size: mp4.length,
      url: mediaUrl(video, sha256(mp4)),
    }),
  );
  if (withVideo) await writeFile(join(root, GUIDE_VIDEO_DIR, video), mp4);
  return { root, out, page };
};

const chapterButton = () =>
  Object.assign(new EventTarget(), {
    setAttribute: () => undefined,
    removeAttribute: () => undefined,
  });

const chapterData = (slot?: string, sectionId?: string) => ({
  dataset: {
    steps: '1',
    file: 'test.mp4',
    goal: 'Смотреть тестовый ролик',
    ...(slot ? { slot, id: sectionId ?? slot } : {}),
  },
  textContent: JSON.stringify([
    { n: 1, title: 'Тестовый шаг', step: 1, pageStep: 1, start: 0, speechStart: 1, end: 5 },
  ]),
});

/**
 * A link inside the player page: the player script checks `event.target instanceof Element`,
 * so `Element` below answers with exactly the objects this factory made.
 */
const stubLinks = new WeakSet<object>();

const createLinkChild = (href: string, location: URL) => {
  const url = new URL(href, location).href;
  const link = {
    href: url,
    closest: (selector: string) =>
      selector === 'a[href]' ? { href: url, target: '', hasAttribute: () => false } : null,
  };
  stubLinks.add(link);
  return link;
};

const LinkChild = {
  [Symbol.hasInstance]: (value: unknown): boolean =>
    typeof value === 'object' && value !== null && stubLinks.has(value),
};

const mountPlayer = (source: string, document: EventTarget, location: URL) => {
  const clickLink = (href: string) => {
    const event = Object.assign(new Event('click', { bubbles: true }), { button: 0 });
    Object.defineProperty(event, 'target', { value: createLinkChild(href, location) });
    document.dispatchEvent(event);
  };
  runInNewContext(
    source,
    {
      document,
      Node: { DOCUMENT_POSITION_FOLLOWING },
      location,
      Element: LinkChild,
      window: new EventTarget(),
      URL,
      matchMedia: () => ({ matches: false }),
    },
    { timeout: 1000 },
  );
  return clickLink;
};

/** The `<video>` the player drives: the play and pause methods flip the state of this very stub. */
interface VideoStub extends EventTarget {
  currentTime: number;
  src: string;
  paused: boolean;
  textTracks: { kind: string; mode: string }[];
  play: () => Promise<void>;
  pause: () => void;
}

const createVideoStub = (): VideoStub => {
  const video: VideoStub = Object.assign(new EventTarget(), {
    currentTime: 0,
    src: '',
    paused: true,
    textTracks: [{ kind: 'subtitles', mode: 'disabled' }],
    play: () => {
      video.paused = false;
      return Promise.resolve();
    },
    pause: () => {
      video.paused = true;
    },
  });
  return video;
};

/** A `<section>` the player builds: the fixture records what the player writes into it. */
interface SectionStub {
  id: string;
  className: string;
  innerHTML: string;
  hidden: boolean;
  setAttribute: () => undefined;
  querySelector: (selector: string) => unknown;
  querySelectorAll: () => unknown[];
  scrollIntoView: (options: { block: string }) => number;
}

interface PlayerFixture {
  clickLink: (href: string) => void;
  sections: SectionStub[];
  goalSections: SectionStub[];
  extraSections: SectionStub[];
  controls: { innerHTML: string }[];
  links: { position: string; html: string }[];
  scrolls: { block: string }[];
  video: VideoStub;
  watch: EventTarget;
  disclosure: EventTarget & { open: boolean };
}

/** `above` is the tag of the heading that precedes the slot in the page, e.g. `H2`. */
export const playerFixture = (
  source: string,
  slot?: string,
  hash = '',
  sectionId?: string,
  above?: string,
): PlayerFixture => {
  const links: { position: string; html: string }[] = [];
  const controls: { innerHTML: string }[] = [];
  const scrolls: { block: string }[] = [];
  const watch = new EventTarget();
  const again = Object.assign(new EventTarget(), { hidden: true });
  const rowTargets = new Map<string, EventTarget>([
    ['[data-watch]', watch],
    ['[data-again]', again],
  ]);
  const row = {
    className: '',
    innerHTML: '',
    querySelector: (selector: string): EventTarget | null => rowTargets.get(selector) ?? null,
  };
  const video = createVideoStub();
  const disclosure = Object.assign(new EventTarget(), { open: false });
  const elements: Record<string, unknown> = {
    video,
    ...(!slot && { '.lesson-video__disclosure': disclosure }),
  };
  const section: SectionStub = {
    id: '',
    className: '',
    innerHTML: '',
    hidden: false,
    setAttribute: () => undefined,
    querySelector: (selector: string) => elements[selector],
    querySelectorAll: () => [chapterButton()],
    scrollIntoView: (options: { block: string }) => scrolls.push(options),
  };
  const sections: SectionStub[] = [];
  const heading = { after: (node: typeof row) => controls.push(node) };
  const step = { id: 'test-step', querySelector: () => heading };
  const goalSections: SectionStub[] = [];
  const extraSections: SectionStub[] = [];
  const anchor = { closest: () => ({ before: (node: SectionStub) => sections.push(node) }) };
  const data = chapterData(slot, sectionId);
  const location = new URL(hash, 'file:///course/guides/p2-git.html');
  const document = Object.assign(new EventTarget(), {
    baseURI: location.href,
    createElement: (tag: string) => {
      if (tag === 'section') return section;
      if (tag === 'div') return row;
      throw new Error(`Unexpected player element: ${tag}`);
    },
    getElementById: (id: string) => {
      if (id === slot)
        return {
          querySelector: () => ({ after: (node: SectionStub) => extraSections.push(node) }),
        };
      if (id === 'work-steps') return anchor;
      return null;
    },
    querySelector: (selector: string) => {
      if (selector === '.lesson-goal')
        return { append: (node: SectionStub) => goalSections.push(node) };
      if (selector === '.lesson-goal__links')
        return {
          insertAdjacentHTML: (position: string, html: string) => links.push({ position, html }),
        };
      return null;
    },
    querySelectorAll: (selector: string) => {
      if (selector === 'script[id^="guide-video-chapters"]') return [data];
      if (selector === '#work-steps .step-list > li') return [step];
      if (selector === 'h1, h2, h3, h4, h5, h6')
        return above
          ? [{ tagName: above, compareDocumentPosition: () => DOCUMENT_POSITION_FOLLOWING }]
          : [];
      throw new Error(`Unexpected player selector: ${selector}`);
    },
  });
  return {
    clickLink: mountPlayer(source, document, location),
    sections,
    goalSections,
    extraSections,
    controls,
    links,
    scrolls,
    video,
    watch,
    disclosure,
  };
};

/** A throwaway root holding the tracked files of one film (manifest, captions, chapters) and its fake mp4. */
export const placeFilm = async (
  root: string,
  spec: VideoSpec,
  film: { file: string; bytes: Buffer; audio?: string | undefined },
): Promise<void> => {
  const { file, bytes, audio } = film;
  for (const path of [spec.manifest, spec.vtt, spec.chapters])
    await mkdir(dirname(join(root, path)), { recursive: true });
  await mkdir(join(root, GUIDE_VIDEO_DIR), { recursive: true });
  await cp(resolve(GUIDE_VIDEO_DIR), join(root, GUIDE_VIDEO_DIR), {
    recursive: true,
    filter: (path) => !path.endsWith('.mp4') && !path.endsWith(VIDEO_MANIFEST_JSON),
  });
  await writeFile(
    join(root, spec.manifest),
    JSON.stringify({
      file,
      sha256: sha256(bytes),
      size: bytes.length,
      url: 'https://media.example.invalid/x',
      ...(audio === undefined ? {} : { audio }),
    }),
  );
  await writeFile(join(root, spec.vtt), 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nТекст ролика.\n');
  await writeFile(join(root, spec.chapters), '[]');
  await writeFile(join(root, GUIDE_VIDEO_DIR, file), bytes);
};
