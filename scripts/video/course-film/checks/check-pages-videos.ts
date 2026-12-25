import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

import { findTranslation } from '../../../i18n/core.ts';
import { loadCatalog } from '../../../i18n/edition/catalogs.ts';
import { hebrewDictionary } from '../../../i18n/hebrew/catalogs.ts';
import {
  CAPTION_LANGUAGES,
  type CaptionLanguage,
  readCaptionPins,
} from '../../captions/delivery/caption-delivery.ts';
import { defaultCourseVoice } from '../../pilot/pilot-video-manifest.ts';
import {
  ALL_GUIDE_VIDEOS,
  GUIDE_VIDEO_DIR,
  GUIDE_VIDEOS,
  localizedTrackPaths,
  readVideoManifest,
  verifyVideoAsset,
} from '../../player/guide-video/guide-video.ts';
import { LANDING_VIDEO, readLandingVideoManifest } from '../../player/landing/landing-video.ts';
import { isOnPages } from '../../player/pages/films-off-pages.ts';
import {
  type CourseFilm,
  filmAsset,
  filmChaptersId,
  filmVideo,
  readCourseFilms,
} from '../course-film-catalog.ts';
import {
  checkCourseFilmPages,
  checkGuideFilmConfig,
  checkSiteSize,
} from './check-course-film-pages.ts';

const sourceRoot = process.cwd();
// An empty argument is not a directory: it falls back to `public`, as the checks need a site build.
const argRoot = process.argv[2];
const outputRoot = resolve(argRoot !== undefined && argRoot.length > 0 ? argRoot : 'public');
const mediaRoot = resolve(outputRoot, 'media');
await checkSiteSize(outputRoot);
const films = await readCourseFilms(sourceRoot);
const sharedBytes = async (
  asset: { file: string; sha256: string; size: number },
  output: string,
) => {
  const bytes = await readFile(output);
  verifyVideoAsset(bytes, asset);
  return bytes;
};
/** A first render: verified where it was downloaded to, and absent from the site. */
const replaced = async (asset: { file: string; sha256: string; size: number }, output: string) => {
  await sharedBytes(asset, resolve(sourceRoot, GUIDE_VIDEO_DIR, asset.file));
  const published = await stat(output).then(
    () => true,
    () => false,
  );
  assert.ok(!published, `${output}: a film replaced by a course film must not be published`);
};
const escape = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const captionPins = await readCaptionPins(sourceRoot);
const checkDeliveryTracks = async (digest: string, mediaDir: string) => {
  if (!captionPins) return undefined;
  const pins = captionPins[digest];
  assert.ok(pins, `No published captions for ${digest}`);
  for (const lang of CAPTION_LANGUAGES)
    await sharedBytes(pins[lang], resolve(mediaDir, pins[lang].file));
  return pins;
};
const playerConfig = (html: string, file: string): Map<string, string> => {
  const escaped = escape(file);
  const match = new RegExp(
    `<script[^>]*id="guide-video-chapters(?:-[^" ]+)?"[^>]*data-file="${escaped}"[^>]*>`,
    'u',
  ).exec(html);
  assert.ok(match, `No player config found for ${file}`);
  return new Map(
    [...match[0].matchAll(/data-([a-z-]+)="([^"]*)"/gu)].map(([, key, value]) => [
      key ?? '',
      value ?? '',
    ]),
  );
};
const hebrewTrackPaths = (spec: (typeof GUIDE_VIDEOS)[number]) => ({
  vtt: spec.vtt.replace(/\.vtt$/u, '.he.vtt'),
  chapters: spec.chapters.replace(/\.chapters\.json$/u, '.chapters.he.json'),
});

const playerGoal = (spec: (typeof GUIDE_VIDEOS)[number], locale: 'en' | 'ru' | 'he'): string => {
  if (!spec.extra) return '';
  if (locale === 'en') return spec.extra.goal;
  const dictionary =
    locale === 'he'
      ? hebrewDictionary(spec.page, sourceRoot)
      : loadCatalog(sourceRoot, 'ru', 'video-player');
  return findTranslation(spec.extra.goal, dictionary) ?? spec.extra.goal;
};

type GuideManifest = Awaited<ReturnType<typeof readVideoManifest>>;

/** An English re-record needs its own verified caption pin, not the Russian one. */
const checkEnglishCaptions = (manifest: GuideManifest): void => {
  if (manifest.localized?.en?.video)
    assert.ok(
      manifest.localized.en.captions,
      `English video ${manifest.localized.en.video.file} must have a verified captions pin`,
    );
};

/** Both side files of the locale: byte-identical to the source, the EN VTT verified as a pin. */
interface TrackCopiesCheck {
  mediaDir: string;
  locale: 'en' | 'ru' | 'he';
  manifest: GuideManifest;
  tracks: { vtt: string; chapters: string };
}

const verifyEnglishVtt = (
  bytes: Buffer,
  locale: 'en' | 'ru' | 'he',
  manifest: GuideManifest,
): void => {
  const english = locale === 'en' ? manifest.localized?.en : undefined;
  if (english?.video && english.captions) verifyVideoAsset(bytes, english.captions);
};

const checkTrackCopies = async ({
  mediaDir,
  locale,
  manifest,
  tracks,
}: TrackCopiesCheck): Promise<void> => {
  for (const sourceTrack of [tracks.vtt, tracks.chapters]) {
    const output = resolve(mediaDir, basename(sourceTrack));
    const bytes = await readFile(output);
    if (sourceTrack === tracks.vtt) verifyEnglishVtt(bytes, locale, manifest);
    assert.deepEqual(
      bytes,
      await readFile(resolve(sourceRoot, sourceTrack)),
      `${output} differs from ${sourceTrack}`,
    );
  }
};

const checkLegacyGuideAssets = async (
  spec: (typeof GUIDE_VIDEOS)[number],
  locale: 'en' | 'ru' | 'he',
  mediaDir: string,
) => {
  const manifest = await readVideoManifest(sourceRoot, spec);
  if (locale === 'en') checkEnglishCaptions(manifest);
  const video = locale === 'en' ? (manifest.localized?.en?.video ?? manifest) : manifest;
  await replaced(video, resolve(mediaDir, video.file));
  const tracks =
    locale === 'he' ? hebrewTrackPaths(spec) : localizedTrackPaths(spec, locale, manifest);
  await checkTrackCopies({ mediaDir, locale, manifest, tracks });
  return video;
};

const checkGuide = async (
  spec: (typeof GUIDE_VIDEOS)[number],
  locale: 'en' | 'ru' | 'he',
  film: CourseFilm,
) => {
  const mediaDir = resolve(mediaRoot, 'guides/assets/video');
  const video = await checkLegacyGuideAssets(spec, locale, mediaDir);
  const page = resolve(outputRoot, locale, spec.page);
  const html = await readFile(page, 'utf8');
  const publishedFile = filmVideo(film, defaultCourseVoice(locale));
  const config = playerConfig(html, publishedFile);
  await checkDeliveryTracks(video.sha256, mediaDir);
  await checkGuideFilmConfig({ html, sourceRoot, film, locale });

  assert.equal(config.get('asset-base'), '../../media/guides/assets/video/');
  if (spec.extra) {
    assert.equal(config.get('goal'), playerGoal(spec, locale));
  }
  assert.ok(
    html.includes('../../media/guides/assets/video/guide-video.js'),
    `${page} does not load the shared player`,
  );
};

for (const spec of GUIDE_VIDEOS) {
  const film = films.find((entry) => entry.guide === spec);
  assert.ok(film, spec.page);
  for (const locale of ['en', 'ru', 'he'] as const) await checkGuide(spec, locale, film);
  process.stdout.write(`Shared guide media and EN/RU/HE player tracks verified: ${spec.page}\n`);
}

const landingManifest = await readLandingVideoManifest(sourceRoot);
const landingSourceDir = dirname(resolve(sourceRoot, LANDING_VIDEO.manifest));
const landingTargetDir = resolve(mediaRoot, LANDING_VIDEO.outputDir.replace(/^media\//u, ''));
const checkLandingChapters = (figure: string, locale: CaptionLanguage, src: string): void => {
  const chapter = /<track kind="chapters"[^>]*>/u.exec(figure)?.[0];
  assert.ok(chapter, `Missing ${locale} landing chapters`);
  assert.ok(chapter.includes(`src="${src}"`), `Missing ${locale} landing chapters`);
  if (locale === 'he') assert.ok(chapter.includes('srclang="he" label="פרקים"'));
};

const oldLandingAssets = (locale: CaptionLanguage) => {
  const english = landingManifest.localized?.en;
  const video = locale === 'en' ? english?.video : landingManifest;
  const captions = locale === 'en' ? english?.captions : landingManifest.tracks.captions;
  const chapters = locale === 'en' ? english?.chapters : landingManifest.tracks.chapters;
  assert.ok(video && captions && chapters, `Missing ${locale} landing assets`);
  return { video, captions, chapters };
};

const checkLandingEdition = (figure: string, atRoot: boolean, locale: CaptionLanguage): void => {
  const film = films.find((entry) => !entry.guide);
  assert.ok(film, 'Landing film missing from catalog');
  const base = `${atRoot ? './' : '../'}media/guides/assets/video/`;
  const voice = defaultCourseVoice(locale);
  const sources = [...figure.matchAll(/<source\b[^>]*\bsrc="([^"]+)"[^>]*>/gu)];
  assert.deepEqual(
    sources.map((entry) => entry[1]),
    [base + filmVideo(film, voice)],
  );
  assert.ok(figure.includes(`poster="${base + filmAsset(film, film.poster)}"`));
  const { captions } = film.editions[voice];
  const tags: string[] = figure.match(/<track kind="subtitles"[^>]*>/gu) ?? [];
  assert.equal(tags.length, CAPTION_LANGUAGES.length);
  for (const lang of CAPTION_LANGUAGES) {
    const tag = tags.find((entry) => entry.includes(`srclang="${lang}"`));
    assert.ok(tag, `Landing ${locale}: missing ${lang}`);
    assert.ok(
      tag.includes(`src="${base + filmAsset(film, captions[lang])}"`),
      `Landing ${locale}: missing ${lang}`,
    );
    assert.equal(tag.endsWith(' default>'), lang === locale);
  }
};

const checkLandingChapterTiming = async (): Promise<void> => {
  const timing = async (file: string) => {
    const vtt = await readFile(resolve(landingTargetDir, file), 'utf8');
    return vtt.split(/\r?\n/u).filter((line) => line.includes(' --> '));
  };
  const ru = landingManifest.tracks.chapters.file;
  const en = landingManifest.localized?.en.chapters.file;
  assert.ok(en, 'Landing EN chapters missing');
  const common = await timing(en);
  assert.ok(common.length > 0, 'Landing cue times missing');
  for (const file of [ru, ru.replace(/\.vtt$/u, '.he.vtt')])
    assert.deepEqual(
      await timing(file),
      common,
      `Landing chapters differ from shared timing: ${file}`,
    );
};

/** Hebrew ships the same VTT files under a `.he` suffix. */
const localeTrack = (locale: CaptionLanguage, file: string): string =>
  locale === 'he' ? file.replace(/\.vtt$/u, '.he.vtt') : file;

const checkLanding = async (locale: CaptionLanguage, atRoot = false) => {
  const { video, captions, chapters } = oldLandingAssets(locale);
  const edition = atRoot
    ? { dir: '', media: './media/landing-route/' }
    : { dir: locale, media: '../media/landing-route/' };
  const page = resolve(outputRoot, edition.dir, LANDING_VIDEO.page);
  const html = await readFile(page, 'utf8');
  const pins = await checkDeliveryTracks(video.sha256, landingTargetDir);
  const figure = /<figure class="hero-media">[\s\S]*?<\/figure>/u.exec(html)?.[0];
  assert.ok(figure, `${page} has no localized landing player`);
  checkLandingEdition(figure, atRoot, locale);
  await replaced(video, resolve(landingTargetDir, video.file));
  checkLandingChapters(figure, locale, edition.media + localeTrack(locale, chapters.file));
  for (const track of pins ? [chapters] : [chapters, captions]) {
    const file = localeTrack(locale, track.file);
    const output = await readFile(resolve(landingTargetDir, file));
    if (locale !== 'he') verifyVideoAsset(output, track);
    assert.deepEqual(output, await readFile(resolve(landingSourceDir, file)), file);
  }
};

/** A film off the pages leaves no player and no place for one. */
const checkFilmsOffPages = async (): Promise<void> => {
  const places = [
    ...ALL_GUIDE_VIDEOS.map((spec) => ({ ...spec, mark: `id="${filmChaptersId(spec)}"` })),
    { ...LANDING_VIDEO, mark: 'class="hero-media"' },
  ].filter((film) => !isOnPages(film));
  for (const { page, mark } of places)
    for (const locale of CAPTION_LANGUAGES) {
      const path = resolve(outputRoot, locale, page);
      const html = await readFile(path, 'utf8');
      assert.ok(!html.includes(mark), `${path} shows a film that is off the pages`);
    }
  process.stdout.write(`Films off the pages: ${places.length}, no player left.\n`);
};

if (isOnPages(LANDING_VIDEO)) {
  for (const locale of CAPTION_LANGUAGES) await checkLanding(locale);
  await checkLanding('en', true);
  await checkLandingChapterTiming();
  process.stdout.write('Shared landing media and root/EN/RU/HE player tracks verified.\n');
}
await checkFilmsOffPages();

await checkCourseFilmPages(outputRoot, films);
