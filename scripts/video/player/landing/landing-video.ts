import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';

import { build } from 'esbuild';

import { LANGUAGE_NAMES } from '../../../i18n/bilingual/bilingual-locales.ts';
import { courseNavigationRow } from '../../../site/navigation/site-navigation-contract.ts';
import {
  CAPTION_LANGUAGES,
  type CaptionFiles,
  type CaptionLanguage,
  publishCaptionEdition,
} from '../../captions/delivery/caption-delivery.ts';
import {
  GUIDE_VIDEO_DIR,
  readVideoManifest,
  verifyVideoAsset,
  type VideoManifest,
} from '../../release/video-manifest.ts';
import { ALL_GUIDE_VIDEOS, pagesWithVideo } from '../guide-video/guide-video.ts';
import { isOnPages } from '../pages/films-off-pages.ts';

const REPOSITORY = resolve(import.meta.dirname, '../../../..');

export const LANDING_VIDEO = {
  page: 'index.html',
  manifest: 'video/landing-route/video-manifest.json',
  outputDir: 'media/landing-route',
};

interface LocalizedLandingVideo {
  video?: Asset & { url: string };
  captions: Track;
  chapters: Track;
}

/** The landing exists in the public build only, and its film can be off the page. */
const landingVideoOnPage = (): boolean =>
  courseNavigationRow() === 'public' && isOnPages(LANDING_VIDEO);

interface PublishedVideo {
  page: string;
  manifest: string;
  outputDir: string;
}

// Only guide players participate in the course map.
/** The films with pinned captions, whether or not a page shows them now. */
export const storedVideos = (): PublishedVideo[] => {
  const films = ALL_GUIDE_VIDEOS.map(({ page, manifest }) => ({
    page,
    manifest,
    outputDir: 'media/guides/assets/video',
  }));
  if (courseNavigationRow() === 'public') films.push(LANDING_VIDEO);
  return films;
};

/** The films the site shows: the build downloads only these. */
export const publishedVideos = (): PublishedVideo[] => storedVideos().filter(isOnPages);

type Asset = Pick<VideoManifest, 'file' | 'sha256' | 'size'>;
type TrackKind = 'captions' | 'chapters';
type Track = Asset & { kind: TrackKind; srclang: string };
type LandingManifest = Omit<VideoManifest, 'localized'> & {
  duration: number;
  poster: Asset;
  tracks: {
    captions: Track;
    chapters: Track;
    chaptersJson: Asset;
  };
  localized?: { en: LocalizedLandingVideo };
};

function assertRecord(value: unknown): asserts value is Record<string, unknown> {
  assert.ok(
    value && typeof value === 'object' && !Array.isArray(value),
    'Expected a manifest object',
  );
}

function asset(value: unknown, filename: RegExp): Asset {
  assertRecord(value);
  const { file, size, sha256 } = value;
  assert.ok(typeof file === 'string' && filename.test(file), 'Invalid local asset filename');
  assert.ok(
    typeof size === 'number' && Number.isSafeInteger(size) && size > 0,
    `Invalid size for ${file}`,
  );
  assert.ok(
    typeof sha256 === 'string' && /^[a-f0-9]{64}$/u.test(sha256),
    `Invalid SHA256 for ${file}`,
  );
  return { file, size, sha256 };
}

function track(value: unknown, expectedKind: TrackKind): Track {
  assertRecord(value);
  const { kind, srclang } = value;
  assert.strictEqual(kind, expectedKind, `Expected track kind ${expectedKind}`);
  assert.ok(
    typeof srclang === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/iu.test(srclang),
    `Invalid language for ${kind}`,
  );
  return { ...asset(value, /^[^/\\]+\.vtt$/iu), kind, srclang };
}

const landingBaseManifest = (manifest: VideoManifest) => ({
  file: manifest.file,
  sha256: manifest.sha256,
  size: manifest.size,
  url: manifest.url,
  ...(manifest.audio === undefined ? {} : { audio: manifest.audio }),
});

/** The English edition pinned in the landing manifest; absent when the manifest has none. */
const localizedLanding = (source: unknown): LandingManifest['localized'] => {
  if (source === undefined) return undefined;
  assertRecord(source);
  assertRecord(source.en);
  const english = source.en;
  const localizedVideo = english.video;
  let video: LocalizedLandingVideo['video'];
  if (localizedVideo !== undefined) {
    assertRecord(localizedVideo);
    const videoAsset = asset(localizedVideo, /^[^/\\]+\.mp4$/iu);
    assert.ok(typeof localizedVideo.url === 'string', 'Invalid localized video URL');
    video = { ...videoAsset, url: localizedVideo.url };
  }
  return {
    en: {
      ...(video ? { video } : {}),
      captions: track(english.captions, 'captions'),
      chapters: track(english.chapters, 'chapters'),
    },
  };
};

export async function readLandingVideoManifest(root = REPOSITORY): Promise<LandingManifest> {
  const manifest = await readVideoManifest(root, LANDING_VIDEO);
  const baseManifest = landingBaseManifest(manifest);
  const raw: unknown = JSON.parse(await readFile(resolve(root, LANDING_VIDEO.manifest), 'utf8'));
  assertRecord(raw);
  const { duration, poster, tracks } = raw;
  assert.ok(
    typeof duration === 'number' && Number.isFinite(duration) && duration > 0,
    'Invalid landing video duration',
  );
  assertRecord(tracks);
  const localized = localizedLanding(raw.localized);
  return {
    ...baseManifest,
    duration,
    poster: asset(poster, /^[^/\\]+\.webp$/iu),
    tracks: {
      captions: track(tracks.captions, 'captions'),
      chapters: track(tracks.chapters, 'chapters'),
      chaptersJson: asset(tracks.chaptersJson, /^[^/\\]+\.json$/iu),
    },
    ...(localized ? { localized } : {}),
  };
}

const absent = (error: NodeJS.ErrnoException): undefined => {
  if (error.code === 'ENOENT') return undefined;
  throw error;
};

const landingTracks = (manifest: LandingManifest, locale: CaptionLanguage) => {
  if (locale !== 'en')
    return {
      video: manifest,
      captions: manifest.tracks.captions,
      chapters: manifest.tracks.chapters,
    };
  const english = manifest.localized?.en;
  assert.ok(english, 'English landing video tracks are missing');
  assert.ok(english.video, 'English landing video audio is missing');
  return { video: english.video, captions: english.captions, chapters: english.chapters };
};

const hebrewAria = (minutes: number, seconds: number): string => {
  const minutesText = minutes === 1 ? 'דקה' : `${minutes} דקות`;
  const secondsText = seconds === 1 ? 'שנייה' : `${seconds} שניות`;
  return `סיור בדף הבית של הקורס, ${minutesText} ו־${secondsText}`;
};

const landingCopy = (
  locale: CaptionLanguage,
  minutes: number,
  seconds: number,
): { aria: string; captions: string; chapters: string; description: string } =>
  locale === 'he'
    ? {
        aria: hebrewAria(minutes, seconds),
        captions: 'כתוביות בעברית',
        chapters: 'פרקים',
        description: 'סיור בדף הבית: מפת PDLC, הקורסים וחומרי העזר',
      }
    : {
        aria: `Video: one route through the course home page, ${minutes} min ${seconds} sec`,
        captions: 'English captions',
        chapters: 'Chapters',
        description: 'Course home overview: PDLC map, courses, and reference guides',
      };

const editionTracks = (
  mediaUrl: (file: string) => string,
  edition: CaptionFiles,
  locale: CaptionLanguage,
): string =>
  CAPTION_LANGUAGES.map(
    (language) =>
      `<track kind="subtitles" srclang="${language}" label="${LANGUAGE_NAMES[language]}" src="${mediaUrl(edition[language])}"${language === locale ? ' default' : ''}>`,
  ).join('\n        ');

const singleCaptionTrack = (mediaUrl: (file: string) => string, captions: Track, label: string) =>
  `<track kind="${captions.kind}" srclang="${captions.srclang}" label="${label}" src="${mediaUrl(captions.file)}" default>`;

interface LandingFigureInput {
  locale: CaptionLanguage;
  video: Asset;
  poster: Asset;
  captions: Track;
  chapters: Track;
  duration: string;
  minutes: number;
  seconds: number;
  mediaBase: string;
  edition?: CaptionFiles | undefined;
}

const landingFigure = ({
  locale,
  video,
  poster,
  captions,
  chapters,
  duration,
  minutes,
  seconds,
  mediaBase,
  edition,
}: LandingFigureInput): string => {
  const copy = landingCopy(locale, minutes, seconds);
  const url = (file: string): string => `${mediaBase}${encodeURIComponent(file)}`;
  const trackMarkup =
    edition === undefined
      ? singleCaptionTrack(url, captions, copy.captions)
      : editionTracks(url, edition, locale);
  const direction = edition === undefined ? '' : `dir="${locale === 'he' ? 'rtl' : 'ltr'}" `;
  const captionsScript =
    edition === undefined ? '' : `<script src="${url('landing-captions.js')}" defer></script>`;
  return `<figure class="hero-media"><video controls preload="metadata" playsinline width="640" height="360" poster="${url(poster.file)}" ${direction}aria-label="${copy.aria}">
        <source src="${url(video.file)}" type="video/mp4">
        ${trackMarkup}
        <track kind="${chapters.kind}" srclang="${chapters.srclang}" label="${copy.chapters}" src="${url(chapters.file)}">
      </video><figcaption>${copy.description} · ${duration}</figcaption></figure>${captionsScript}`;
};

const SECONDS_IN_MINUTE = 60;

/** Whole seconds and the `m:ss` text, as the browser shows the length in the player controls (70.6 s → 1:10). */
const landingDuration = (total: number): { duration: string; minutes: number; seconds: number } => {
  const whole = Math.floor(total);
  const minutes = Math.floor(whole / SECONDS_IN_MINUTE);
  const seconds = whole % SECONDS_IN_MINUTE;
  return { duration: `${minutes}:${String(seconds).padStart(2, '0')}`, minutes, seconds };
};

/** The landing film's mp4 from the verified download; only an English build insists on its presence. */
const verifiedLandingVideo = async (
  root: string,
  locale: CaptionLanguage,
  videoAsset: Asset,
): Promise<Buffer | undefined> => {
  const mp4 = await readFile(resolve(root, GUIDE_VIDEO_DIR, videoAsset.file)).catch(absent);
  if (!mp4) {
    if (locale === 'en') throw new Error(`${videoAsset.file} is missing from the video cache`);
    return undefined;
  }
  verifyVideoAsset(mp4, videoAsset);
  return mp4;
};

/** The bytes of every tracked landing asset, each verified against its pin before it is kept. */
const verifiedAssetBytes = async (
  source: string,
  items: readonly Asset[],
): Promise<[string, Buffer][]> => {
  const assets: [string, Buffer][] = [];
  for (const item of items) {
    const bytes = await readFile(resolve(source, item.file));
    verifyVideoAsset(bytes, item);
    assets.push([item.file, bytes]);
  }
  return assets;
};

const landingMediaPaths = (
  outputDir: string,
  siteRoot?: string,
): { target: string; page: string; mediaBase: string } => {
  const target = resolve(siteRoot ?? outputDir, LANDING_VIDEO.outputDir);
  const page = resolve(outputDir, LANDING_VIDEO.page);
  const relativeMedia = relative(dirname(page), target).replaceAll('\\', '/');
  const mediaBase = `${relativeMedia.startsWith('.') ? relativeMedia : `./${relativeMedia}`}/`;
  return { target, page, mediaBase };
};

/** The Hebrew captions of a track: a `.he.vtt` copy beside the player, named with the `he` language. */
const hebrewTrack = async (source: string, target: string, track: Track): Promise<Track> => {
  const file = track.file.replace(/\.vtt$/u, '.he.vtt');
  const bytes = await readFile(resolve(source, file));
  await writeFile(resolve(target, file), bytes);
  return { ...track, file, srclang: 'he' };
};

/** The tracks the figure names: a Hebrew page names its own captions, unless the edition already has them. */
const figureTracks = async (
  locale: CaptionLanguage,
  edition: CaptionFiles | undefined,
  ctx: { source: string; target: string; captions: Track; chapters: Track },
): Promise<{ captions: Track; chapters: Track }> => {
  if (locale !== 'he') return { captions: ctx.captions, chapters: ctx.chapters };
  return {
    captions:
      edition === undefined
        ? await hebrewTrack(ctx.source, ctx.target, ctx.captions)
        : ctx.captions,
    chapters: await hebrewTrack(ctx.source, ctx.target, ctx.chapters),
  };
};

/** Bundle the caption switcher and write it next to the player. */
const addCaptionsRuntime = async (target: string): Promise<void> => {
  const runtime = resolve(REPOSITORY, GUIDE_VIDEO_DIR, 'landing-captions.ts');
  const bundle = await build({
    entryPoints: [runtime],
    bundle: true,
    target: 'es2022',
    write: false,
  });
  const [output] = bundle.outputFiles;
  assert.ok(output, 'esbuild returned no output file for the caption switcher');
  await writeFile(resolve(target, 'landing-captions.js'), output.text);
};

/** Swap the landing-film marker of the home page for the built figure. */
const replaceLandingMarker = async (page: string, figure: string): Promise<void> => {
  const html = await readFile(page, 'utf8');
  const marker = /<!-- landing-film:[\s\S]*?-->/u;
  assert.match(html, marker, 'Missing landing-film marker');
  await writeFile(
    page,
    html.replace(marker, () => figure),
  );
};

interface LandingContext {
  manifest: LandingManifest;
  selected: ReturnType<typeof landingTracks>;
  mp4: Buffer;
  source: string;
  target: string;
  page: string;
  mediaBase: string;
}

/** Everything the landing figure needs, or nothing when the switches are off or the files are absent. */
const landingContext = async (input: {
  outputDir: string;
  root: string;
  locale: CaptionLanguage;
  siteRoot?: string | undefined;
}): Promise<LandingContext | undefined> => {
  const { outputDir, root, locale, siteRoot } = input;
  if (!pagesWithVideo() || !landingVideoOnPage()) return undefined;
  const manifest = await readLandingVideoManifest(root).catch(absent);
  if (!manifest) return undefined;
  const selected = landingTracks(manifest, locale);
  const mp4 = await verifiedLandingVideo(root, locale, selected.video);
  if (!mp4) return undefined;
  return {
    manifest,
    selected,
    mp4,
    source: dirname(resolve(root, LANDING_VIDEO.manifest)),
    ...landingMediaPaths(outputDir, siteRoot),
  };
};

/** The figure markup for the home page; its extra tracks first reach the player directory. */
const renderLandingFigure = async (
  locale: CaptionLanguage,
  edition: CaptionFiles | undefined,
  ctx: LandingContext,
): Promise<string> => {
  const { manifest, selected, source, target, mediaBase } = ctx;
  const tracks = await figureTracks(locale, edition, {
    source,
    target,
    captions: selected.captions,
    chapters: selected.chapters,
  });
  return landingFigure({
    locale,
    video: selected.video,
    poster: manifest.poster,
    ...tracks,
    ...landingDuration(manifest.duration),
    mediaBase,
    edition,
  });
};

/** Build from the verified local download. The release URL belongs only to video:fetch. */
export const addLandingVideo = async (
  outputDir: string,
  root = REPOSITORY,
  locale: CaptionLanguage = 'ru',
  siteRoot?: string,
): Promise<boolean> => {
  const ctx = await landingContext({ outputDir, root, locale, siteRoot });
  if (!ctx) return false;
  const { manifest, selected, mp4, source, target, page } = ctx;
  const videoAsset = selected.video;
  const assets: [string, Buffer][] = [
    [videoAsset.file, mp4],
    ...(await verifiedAssetBytes(source, [manifest.poster, selected.captions, selected.chapters])),
  ];
  await mkdir(target, { recursive: true });
  for (const [file, bytes] of assets) await writeFile(resolve(target, file), bytes);
  const edition = await publishCaptionEdition(root, LANDING_VIDEO.manifest, videoAsset, target);
  if (edition) await addCaptionsRuntime(target);
  const figure = await renderLandingFigure(locale, edition, ctx);
  await replaceLandingMarker(page, figure);
  return true;
};
