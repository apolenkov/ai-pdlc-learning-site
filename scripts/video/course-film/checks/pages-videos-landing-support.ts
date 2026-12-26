// The synthetic landing pages the pages-videos checker runs against (pages-videos.test.ts):
// one manifest with an English re-record, its media cached, four locale pages around one media folder.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { LANDING_VIDEO } from '../../player/landing/landing-video.ts';
import { sha256 as digest } from '../../release/video-manifest.ts';
import { type LandingFixture, localizedLandingFixture } from '../course-film-pages-test-support.ts';
import {
  cacheVideo,
  fixtureVideo,
  isRecord,
  recordField,
  stringValue,
  writeJson,
} from './pages-videos-test-support.ts';

const LANDING_RU = 'landing-ru.mp4';
const LANDING_EN = 'landing-en.mp4';
const LANDING_BASE = '../media/landing-route/';

/** Hebrew ships the same caption files under a `.he` suffix. */
const hebrewName = (file: string): string => file.replace(/\.vtt$/u, '.he.vtt');

/** The name of every side file the landing player ships, by locale. */
interface TrackNames {
  russianCaptions: string;
  russianChapters: string;
  englishCaptions: string;
  englishChapters: string;
  hebrewCaptions: string;
  hebrewChapters: string;
}

interface PublishedLanding {
  sourceDir: string;
  manifest: Record<string, unknown>;
  english: Record<string, unknown>;
}

/** The landing manifest with an EN re-record merged, written to the fixture with its media cached. */
async function publishLandingManifest(sourceRoot: string, root: string): Promise<PublishedLanding> {
  const sourceDir = dirname(resolve(sourceRoot, LANDING_VIDEO.manifest));
  const source: unknown = JSON.parse(
    await readFile(resolve(sourceRoot, LANDING_VIDEO.manifest), 'utf8'),
  );
  assert.ok(isRecord(source));
  const russianBytes = Buffer.from('synthetic landing video');
  const englishBytes = Buffer.from('synthetic English landing video');
  const manifest = fixtureVideo(source, LANDING_RU, russianBytes);
  const english = recordField(recordField(manifest, 'localized'), 'en');
  const englishVideo = recordField(english, 'video');
  assert.ok(english && englishVideo);
  english.video = {
    ...englishVideo,
    file: LANDING_EN,
    size: englishBytes.length,
    sha256: digest(englishBytes),
    url: 'https://example.test/landing-en.mp4',
  };
  await writeJson(resolve(root, LANDING_VIDEO.manifest), manifest);
  await cacheVideo(root, LANDING_RU, russianBytes);
  await cacheVideo(root, LANDING_EN, englishBytes);
  return { sourceDir, manifest, english };
}

/** The names come from the pins the manifest carries; Hebrew only renames the Russian files. */
function landingTrackNames(
  manifest: Record<string, unknown>,
  english: Record<string, unknown>,
): TrackNames {
  const russianTracks = recordField(manifest, 'tracks');
  const russianCaptions = recordField(russianTracks, 'captions');
  const englishCaptions = recordField(english, 'captions');
  assert.ok(russianTracks && russianCaptions && englishCaptions);
  const russianChapters = stringValue(recordField(russianTracks, 'chapters')?.file);
  return {
    russianCaptions: stringValue(russianCaptions.file),
    russianChapters,
    englishCaptions: stringValue(englishCaptions.file),
    englishChapters: stringValue(recordField(english, 'chapters')?.file),
    hebrewCaptions: hebrewName(stringValue(russianCaptions.file)),
    hebrewChapters: hebrewName(russianChapters),
  };
}

/** Every side file, byte-identical to the source, in the fixture tree and in the built media. */
interface LandingTracksCopy {
  sourceDir: string;
  root: string;
  landingMedia: string;
  files: string[];
}

async function copyLandingTracks({
  sourceDir,
  root,
  landingMedia,
  files,
}: LandingTracksCopy): Promise<void> {
  await mkdir(landingMedia, { recursive: true });
  for (const file of files) {
    const bytes = await readFile(resolve(sourceDir, file));
    await writeFile(resolve(root, 'video/landing-route', file), bytes);
    await writeFile(resolve(landingMedia, file), bytes);
  }
}

interface LandingPage {
  page: string;
  fixture: LandingFixture;
}

/** The four pages: EN plays its own video, RU and HE play the Russian one, HE gets `.he` tracks. */
function landingPages(names: TrackNames): LandingPage[] {
  const tracks = {
    en: { video: LANDING_EN, captions: names.englishCaptions, chapters: names.englishChapters },
    ru: { video: LANDING_RU, captions: names.russianCaptions, chapters: names.russianChapters },
    he: { video: LANDING_RU, captions: names.hebrewCaptions, chapters: names.hebrewChapters },
  };
  const rows: ['en' | 'he' | 'ru', string][] = [
    ['en', 'en/index.html'],
    ['ru', 'ru/index.html'],
    ['he', 'he/index.html'],
    ['en', 'index.html'],
  ];
  return rows.map(([locale, page]) => ({
    page,
    fixture: {
      base: page === 'index.html' ? './media/landing-route/' : LANDING_BASE,
      ...tracks[locale],
      lang: locale,
    },
  }));
}

/** A built landing page tree: manifest, cached media and the four locale pages. */
export const createLandingFixture = async (
  sourceRoot: string,
  root: string,
): Promise<{ captions: string; chapters: string }> => {
  const siteRoot = resolve(root, 'dist/site');
  const published = await publishLandingManifest(sourceRoot, root);
  const names = landingTrackNames(published.manifest, published.english);
  await copyLandingTracks({
    sourceDir: published.sourceDir,
    root,
    landingMedia: resolve(siteRoot, 'media/landing-route'),
    files: [
      names.russianCaptions,
      names.russianChapters,
      names.englishCaptions,
      names.englishChapters,
      names.hebrewCaptions,
      names.hebrewChapters,
    ],
  });
  for (const { page, fixture } of landingPages(names))
    await writeFile(resolve(siteRoot, page), localizedLandingFixture(fixture));
  return { captions: names.hebrewCaptions, chapters: names.hebrewChapters };
};
