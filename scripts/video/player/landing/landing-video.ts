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

export async function readLandingVideoManifest(root = REPOSITORY): Promise<LandingManifest> {
  const manifest = await readVideoManifest(root, LANDING_VIDEO);
  const baseManifest = {
    file: manifest.file,
    sha256: manifest.sha256,
    size: manifest.size,
    url: manifest.url,
    ...(manifest.audio === undefined ? {} : { audio: manifest.audio }),
  };
  const raw: unknown = JSON.parse(await readFile(resolve(root, LANDING_VIDEO.manifest), 'utf8'));
  assertRecord(raw);
  const fields = raw;
  const { duration, poster, tracks } = fields;
  assert.ok(
    typeof duration === 'number' && Number.isFinite(duration) && duration > 0,
    'Invalid landing video duration',
  );
  assertRecord(tracks);
  const localizedSource = fields.localized;
  let localized: LandingManifest['localized'];
  if (localizedSource !== undefined) {
    assertRecord(localizedSource);
    assertRecord(localizedSource.en);
    const english = localizedSource.en;
    const localizedVideo = english.video;
    let video: LocalizedLandingVideo['video'];
    if (localizedVideo !== undefined) {
      assertRecord(localizedVideo);
      const videoAsset = asset(localizedVideo, /^[^/\\]+\.mp4$/iu);
      assert.ok(typeof localizedVideo.url === 'string', 'Invalid localized video URL');
      video = { ...videoAsset, url: localizedVideo.url };
    }
    localized = {
      en: {
        ...(video ? { video } : {}),
        captions: track(english.captions, 'captions'),
        chapters: track(english.chapters, 'chapters'),
      },
    };
  }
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

const landingFigure = (
  locale: CaptionLanguage,
  video: Asset,
  poster: Asset,
  captions: Track,
  chapters: Track,
  duration: string,
  minutes: number,
  seconds: number,
  mediaBase: string,
  edition?: CaptionFiles,
): string => {
  const copy =
    locale === 'he'
      ? {
          aria: `סיור בדף הבית של הקורס, ${minutes === 1 ? 'דקה' : `${minutes} דקות`} ו־${seconds === 1 ? 'שנייה' : `${seconds} שניות`}`,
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
  const url = (file: string): string => `${mediaBase}${encodeURIComponent(file)}`;
  const trackMarkup = edition
    ? CAPTION_LANGUAGES.map(
        (language) =>
          `<track kind="subtitles" srclang="${language}" label="${LANGUAGE_NAMES[language]}" src="${url(edition[language])}"${language === locale ? ' default' : ''}>`,
      ).join('\n        ')
    : `<track kind="${captions.kind}" srclang="${captions.srclang}" label="${copy.captions}" src="${url(captions.file)}" default>`;
  return `<figure class="hero-media"><video controls preload="metadata" playsinline width="640" height="360" poster="${url(poster.file)}" ${edition ? `dir="${locale === 'he' ? 'rtl' : 'ltr'}" ` : ''}aria-label="${copy.aria}">
        <source src="${url(video.file)}" type="video/mp4">
        ${trackMarkup}
        <track kind="${chapters.kind}" srclang="${chapters.srclang}" label="${copy.chapters}" src="${url(chapters.file)}">
      </video><figcaption>${copy.description} · ${duration}</figcaption></figure>${edition ? `<script src="${url('landing-captions.js')}" defer></script>` : ''}`;
};

/** Build from the verified local download. The release URL belongs only to video:fetch. */
export const addLandingVideo = async (
  outputDir: string,
  root = REPOSITORY,
  locale: CaptionLanguage = 'ru',
  siteRoot?: string,
): Promise<boolean> => {
  if (!pagesWithVideo() || !landingVideoOnPage()) return false;
  const manifest = await readLandingVideoManifest(root).catch(absent);
  if (!manifest) return false;
  const selected = landingTracks(manifest, locale);
  const videoAsset = selected.video;
  const mp4 = await readFile(resolve(root, GUIDE_VIDEO_DIR, videoAsset.file)).catch(absent);
  if (!mp4) {
    if (locale === 'en') throw new Error(`${videoAsset.file} is missing from the video cache`);
    return false;
  }
  verifyVideoAsset(mp4, videoAsset);

  const source = dirname(resolve(root, LANDING_VIDEO.manifest));
  const { poster } = manifest;
  const { captions, chapters } = selected;
  const assets: [string, Buffer][] = [[videoAsset.file, mp4]];
  for (const asset of [poster, captions, chapters]) {
    const bytes = await readFile(resolve(source, asset.file));
    verifyVideoAsset(bytes, asset);
    assets.push([asset.file, bytes]);
  }
  // Whole seconds, as the browser shows the length in the player controls (70.6 s → 1:10).
  const seconds = Math.floor(manifest.duration);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  const duration = `${minutes}:${String(remainder).padStart(2, '0')}`;
  const target = resolve(siteRoot ?? outputDir, LANDING_VIDEO.outputDir);
  const page = resolve(outputDir, LANDING_VIDEO.page);
  const relativeMedia = relative(dirname(page), target).replaceAll('\\', '/');
  const mediaBase = `${relativeMedia.startsWith('.') ? relativeMedia : `./${relativeMedia}`}/`;
  await mkdir(target, { recursive: true });
  for (const [file, bytes] of assets) await writeFile(resolve(target, file), bytes);
  const hebrewTrack = async (track: Track): Promise<Track> => {
    const file = track.file.replace(/\.vtt$/u, '.he.vtt');
    const bytes = await readFile(resolve(source, file));
    await writeFile(resolve(target, file), bytes);
    return { ...track, file, srclang: 'he' };
  };
  const edition = await publishCaptionEdition(root, LANDING_VIDEO.manifest, videoAsset, target);
  if (edition) {
    const runtime = resolve(REPOSITORY, GUIDE_VIDEO_DIR, 'landing-captions.ts');
    const bundle = await build({
      entryPoints: [runtime],
      bundle: true,
      target: 'es2022',
      write: false,
    });
    await writeFile(resolve(target, 'landing-captions.js'), bundle.outputFiles[0]!.text);
  }
  const figure = landingFigure(
    locale,
    videoAsset,
    poster,
    locale === 'he' && !edition ? await hebrewTrack(captions) : captions,
    locale === 'he' ? await hebrewTrack(chapters) : chapters,
    duration,
    minutes,
    remainder,
    mediaBase,
    edition,
  );
  const html = await readFile(page, 'utf8');
  const marker = /<!-- landing-film:[\s\S]*?-->/u;
  assert.match(html, marker, 'Missing landing-film marker');
  await writeFile(
    page,
    html.replace(marker, () => figure),
  );
  return true;
};
