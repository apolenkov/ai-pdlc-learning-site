// The synthetic guide pages the pages-videos checker runs against, built from the real manifests.
// Shared by pages-videos.test.ts and pages-videos-landing-support.ts.
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

import { parse } from 'yaml';

import { findTranslation } from '../../../i18n/core.ts';
import { loadCatalog } from '../../../i18n/edition/catalogs.ts';
import { hebrewDictionary } from '../../../i18n/hebrew/catalogs.ts';
import {
  GUIDE_VIDEO_DIR,
  GUIDE_VIDEOS,
  localizedTrackPaths,
  readVideoManifest,
} from '../../player/guide-video/guide-video.ts';
import type { VideoSpec } from '../../player/guide-video/guide-video-spec.ts';
import { sha256 as digest } from '../../release/video-manifest.ts';
import { filmChaptersId } from '../course-film-catalog.ts';

export const workflowRuns = async (): Promise<string[]> => {
  const flow: unknown = parse(await readFile('.github/workflows/pages.yml', 'utf8'));
  assert.ok(flow && typeof flow === 'object' && 'jobs' in flow);
  const jobs = flow.jobs;
  assert.ok(jobs && typeof jobs === 'object' && 'build' in jobs);
  const build = jobs.build;
  assert.ok(build && typeof build === 'object' && 'steps' in build && Array.isArray(build.steps));
  const steps: unknown[] = build.steps;
  return steps.flatMap((step) =>
    step && typeof step === 'object' && 'run' in step && typeof step.run === 'string'
      ? [step.run]
      : [],
  );
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export const recordField = (value: unknown, key: string): Record<string, unknown> | undefined => {
  if (!isRecord(value)) return undefined;
  const field = value[key];
  return isRecord(field) ? field : undefined;
};

export const stringValue = (value: unknown): string => {
  assert.ok(typeof value === 'string');
  return value;
};

export const writeJson = async (path: string, value: unknown): Promise<void> => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
};

/** The downloaded copy of a first render, where the build and the checker read it. */
export const cacheVideo = async (root: string, name: string, bytes: Buffer): Promise<void> => {
  await mkdir(resolve(root, GUIDE_VIDEO_DIR), { recursive: true });
  await writeFile(resolve(root, GUIDE_VIDEO_DIR, name), bytes);
};

/** The manifest names the published file and its pin; the fixture restates the manifest with its own bytes. */
export const fixtureVideo = (
  manifest: Record<string, unknown>,
  file: string,
  bytes: Buffer,
): Record<string, unknown> => {
  const video = {
    file,
    size: bytes.length,
    sha256: digest(bytes),
    url: `https://example.test/${file}`,
  };
  const english = recordField(recordField(manifest, 'localized'), 'en');
  const englishVideo = recordField(english, 'video');
  if (english && englishVideo) english.video = { ...englishVideo, ...video };
  return { ...manifest, ...video };
};

/** The English dub of guide 0, the only guide re-recorded with its own captions. */
const DUB_VTT = 'guide-0-dub.en.vtt';

/** Guide 0 has an English dub: its caption file is written next to the manifest and pinned. */
const dubCaptions = async (root: string, spec: VideoSpec): Promise<Record<string, unknown>> => {
  const bytes = Buffer.from('WEBVTT\n\n00:00:00.200 --> 00:00:02.100\nEN dub cue.\n');
  const path = resolve(root, dirname(spec.manifest), DUB_VTT);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  return { file: DUB_VTT, size: bytes.length, sha256: digest(bytes) };
};

/** One guide's manifest with its English re-record, as the fixture publishes it. */
interface EnglishVariant {
  manifest: Record<string, unknown>;
  index: number;
  spec: VideoSpec;
  root: string;
  englishBytes: Buffer;
}

/** A guide manifest with the EN variant merged in, and the EN video when one was made. */
interface EnglishVariantResult {
  manifest: Record<string, unknown>;
  englishVideo: Record<string, unknown> | undefined;
}

/** The EN variant of one guide: its video, and for guide 0 a caption pin too. */
const fixtureEnglishVariant = async ({
  manifest,
  index,
  spec,
  root,
  englishBytes,
}: EnglishVariant): Promise<EnglishVariantResult> => {
  const localized = recordField(manifest, 'localized') ?? {};
  const englishManifest = recordField(localized, 'en') ?? {};
  const sourceVideo = recordField(englishManifest, 'video');
  const englishVideo =
    sourceVideo || index === 0
      ? {
          ...(sourceVideo ?? {}),
          file: `guide-${index}-en.mp4`,
          size: englishBytes.length,
          sha256: digest(englishBytes),
          url: `https://example.test/guide-${index}-en.mp4`,
        }
      : undefined;
  if (englishVideo) englishManifest.video = englishVideo;
  if (index === 0) englishManifest.captions = await dubCaptions(root, spec);
  localized.en = englishManifest;
  return { manifest: { ...manifest, localized }, englishVideo };
};

/** The chapter script the fixture page carries for one film of one locale. */
interface ScriptConfig {
  spec: VideoSpec;
  locale: 'en' | 'ru' | 'he';
  file: string;
  vtt: string;
  sourceRoot: string;
}

interface LocalizedGoal {
  goal: string;
  page: string;
  locale: 'en' | 'ru' | 'he';
  sourceRoot: string;
}

const localizedGoal = ({ goal, page, locale, sourceRoot }: LocalizedGoal): string => {
  if (locale === 'en') return goal;
  const dictionary =
    locale === 'he'
      ? hebrewDictionary(page, sourceRoot)
      : loadCatalog(sourceRoot, 'ru', 'video-player');
  return findTranslation(goal, dictionary) ?? goal;
};

const goalAttribute = ({ spec, locale, sourceRoot }: ScriptConfig): string =>
  spec.extra
    ? ` data-goal="${localizedGoal({ goal: spec.extra.goal, page: spec.page, locale, sourceRoot })}"`
    : '';

const scriptConfig = ({ spec, locale, file, vtt, sourceRoot }: ScriptConfig): string =>
  `<script type="application/json" id="${filmChaptersId(spec)}" data-file="${file}" data-vtt="${vtt}" data-asset-base="../../media/guides/assets/video/"${goalAttribute({ spec, locale, file, vtt, sourceRoot })}>[]</script>`;

export const hebrewTrackPaths = (spec: VideoSpec): { vtt: string; chapters: string } => ({
  vtt: spec.vtt.replace(/\.vtt$/u, '.he.vtt'),
  chapters: spec.chapters.replace(/\.chapters\.json$/u, '.chapters.he.json'),
});

const pushPageConfig = (pageConfigs: Map<string, string[]>, key: string, config: string): void => {
  const configs = pageConfigs.get(key) ?? [];
  configs.push(config);
  pageConfigs.set(key, configs);
};

/** The Hebrew side files of one guide: the same bytes under the `.he` names, plus the HE page tag. */
interface HebrewGuideFixture {
  sourceRoot: string;
  root: string;
  guideMedia: string;
  spec: VideoSpec;
  baseFile: string;
  pageConfigs: Map<string, string[]>;
}

const addHebrewGuideFixture = async ({
  sourceRoot,
  root,
  guideMedia,
  spec,
  baseFile,
  pageConfigs,
}: HebrewGuideFixture): Promise<void> => {
  const tracks = hebrewTrackPaths(spec);
  for (const sourceTrack of [tracks.vtt, tracks.chapters]) {
    const bytes = await readFile(resolve(sourceRoot, sourceTrack));
    const fixturePath = resolve(root, sourceTrack);
    await mkdir(dirname(fixturePath), { recursive: true });
    await writeFile(fixturePath, bytes);
    await writeFile(resolve(guideMedia, basename(sourceTrack)), bytes);
  }
  pushPageConfig(
    pageConfigs,
    `he/${spec.page}`,
    scriptConfig({ spec, locale: 'he', file: baseFile, vtt: basename(tracks.vtt), sourceRoot }),
  );
};

interface LocaleTracks {
  sourceRoot: string;
  root: string;
  guideMedia: string;
  tracks: { vtt: string; chapters: string };
  enDub: boolean;
}

/** The EN/RU side files of one guide: guide 0 takes its English dub from the fixture, the rest come from the source. */
const copyLocaleTracks = async ({
  sourceRoot,
  root,
  guideMedia,
  tracks,
  enDub,
}: LocaleTracks): Promise<void> => {
  for (const sourceTrack of [tracks.vtt, tracks.chapters]) {
    const sourcePath =
      enDub && sourceTrack.endsWith(DUB_VTT)
        ? resolve(root, sourceTrack)
        : resolve(sourceRoot, sourceTrack);
    const fixturePath = resolve(root, sourceTrack);
    await mkdir(dirname(fixturePath), { recursive: true });
    const bytes = await readFile(sourcePath);
    await writeFile(fixturePath, bytes);
    await writeFile(resolve(guideMedia, basename(sourceTrack)), bytes);
  }
};

/** One locale of one guide fixture: its side files and the chapter tag of its page. */
interface GuideLocaleFixture {
  sourceRoot: string;
  root: string;
  guideMedia: string;
  spec: VideoSpec;
  locale: 'en' | 'ru';
  enDub: boolean;
  fixtureManifest: Awaited<ReturnType<typeof readVideoManifest>>;
  manifest: Record<string, unknown>;
  englishVideo: Record<string, unknown> | undefined;
  pageConfigs: Map<string, string[]>;
}

const addGuideLocale = async ({
  sourceRoot,
  root,
  guideMedia,
  spec,
  locale,
  enDub,
  fixtureManifest,
  manifest,
  englishVideo,
  pageConfigs,
}: GuideLocaleFixture): Promise<void> => {
  const tracks = localizedTrackPaths(spec, locale, fixtureManifest);
  await copyLocaleTracks({ sourceRoot, root, guideMedia, tracks, enDub });
  const localeManifest = locale === 'en' && englishVideo ? englishVideo : manifest;
  pushPageConfig(
    pageConfigs,
    `${locale}/${spec.page}`,
    scriptConfig({
      spec,
      locale,
      file: stringValue(localeManifest.file),
      vtt: basename(tracks.vtt),
      sourceRoot,
    }),
  );
};

/** The generated media of one guide lands in the download cache the checker reads. */
interface CachedGuideMedia {
  root: string;
  guideBytes: Map<string, Buffer>;
  variant: EnglishVariantResult;
  baseBytes: Buffer;
  englishBytes: Buffer;
}

async function cacheGuideMedia({
  root,
  guideBytes,
  variant,
  baseBytes,
  englishBytes,
}: CachedGuideMedia): Promise<void> {
  const mediaFiles = [
    { asset: variant.manifest, bytes: baseBytes },
    ...(variant.englishVideo ? [{ asset: variant.englishVideo, bytes: englishBytes }] : []),
  ];
  for (const { asset, bytes } of mediaFiles) {
    const name = stringValue(asset.file);
    await cacheVideo(root, name, bytes);
    guideBytes.set(name, bytes);
  }
}

/** One guide's fixture manifest written and re-read, with its media cached. */
interface GuideVariant {
  sourceRoot: string;
  root: string;
  index: number;
  spec: VideoSpec;
  baseFile: string;
  baseBytes: Buffer;
  englishBytes: Buffer;
  guideBytes: Map<string, Buffer>;
}

interface GuidePublished {
  variant: EnglishVariantResult;
  fixtureManifest: Awaited<ReturnType<typeof readVideoManifest>>;
}

async function publishGuideVariant({
  sourceRoot,
  root,
  index,
  spec,
  baseFile,
  baseBytes,
  englishBytes,
  guideBytes,
}: GuideVariant): Promise<GuidePublished> {
  const source: unknown = JSON.parse(await readFile(resolve(sourceRoot, spec.manifest), 'utf8'));
  assert.ok(isRecord(source));
  const variant = await fixtureEnglishVariant({
    manifest: fixtureVideo(source, baseFile, baseBytes),
    index,
    spec,
    root,
    englishBytes,
  });
  await writeJson(resolve(root, spec.manifest), variant.manifest);
  const fixtureManifest = await readVideoManifest(root, spec);
  await cacheGuideMedia({ root, guideBytes, variant, baseBytes, englishBytes });
  return { variant, fixtureManifest };
}

/** The EN and RU pages of one guide; guide 0's EN page plays the dub. */
interface GuideLocales {
  sourceRoot: string;
  root: string;
  guideMedia: string;
  index: number;
  spec: VideoSpec;
  published: GuidePublished;
  pageConfigs: Map<string, string[]>;
}

async function addGuideLocales({
  sourceRoot,
  root,
  guideMedia,
  index,
  spec,
  published,
  pageConfigs,
}: GuideLocales): Promise<void> {
  for (const locale of ['en', 'ru'] as const)
    await addGuideLocale({
      sourceRoot,
      root,
      guideMedia,
      spec,
      locale,
      enDub: index === 0 && locale === 'en',
      fixtureManifest: published.fixtureManifest,
      manifest: published.variant.manifest,
      englishVideo: published.variant.englishVideo,
      pageConfigs,
    });
}

/** One guide of the fixture: manifest, cached media, and the page tags of its three locales. */
interface OneGuide {
  sourceRoot: string;
  root: string;
  guideMedia: string;
  index: number;
  spec: VideoSpec;
  guideBytes: Map<string, Buffer>;
  pageConfigs: Map<string, string[]>;
}

async function addOneGuide({
  sourceRoot,
  root,
  guideMedia,
  index,
  spec,
  guideBytes,
  pageConfigs,
}: OneGuide): Promise<void> {
  const baseFile = `guide-${index}.mp4`;
  const baseBytes = Buffer.from(`synthetic guide media ${index}`);
  const englishBytes = Buffer.from(`synthetic English guide media ${index}`);
  const published = await publishGuideVariant({
    sourceRoot,
    root,
    index,
    spec,
    baseFile,
    baseBytes,
    englishBytes,
    guideBytes,
  });
  await addGuideLocales({ sourceRoot, root, guideMedia, index, spec, published, pageConfigs });
  await addHebrewGuideFixture({ sourceRoot, root, guideMedia, spec, baseFile, pageConfigs });
}

export const createGuideFixture = async (
  sourceRoot: string,
  root: string,
): Promise<Map<string, Buffer>> => {
  const siteRoot = resolve(root, 'dist/site');
  const guideMedia = resolve(siteRoot, 'media/guides/assets/video');
  await mkdir(guideMedia, { recursive: true });
  const guideBytes = new Map<string, Buffer>();
  const pageConfigs = new Map<string, string[]>();
  for (const [index, spec] of GUIDE_VIDEOS.entries())
    await addOneGuide({ sourceRoot, root, guideMedia, index, spec, guideBytes, pageConfigs });
  for (const [key, configs] of pageConfigs) {
    const page = resolve(siteRoot, key);
    await mkdir(dirname(page), { recursive: true });
    await writeFile(
      page,
      `<html><body><script src="../../media/guides/assets/video/guide-video.js"></script>${configs.join('')}</body></html>`,
    );
  }
  return guideBytes;
};

/** A first render copied into the site is refused. */
export const checkPublishedFirstRender = async (
  output: string,
  bytes: Buffer,
  run: () => { status: number | null; stderr: string },
): Promise<void> => {
  await writeFile(output, bytes);
  const shipped = run();
  assert.notEqual(shipped.status, 0);
  assert.match(shipped.stderr, /a film replaced by a course film must not be published/u);
  await rm(output);
};
