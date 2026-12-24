import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

import {
  readVideoManifest,
  verifyVideoAsset,
  type VideoManifest,
} from '../../release/video-manifest.ts';
import {
  applySpeechEdits,
  chapter,
  normalize,
  pairEnglish,
  parseSpeech,
  readEdits,
} from './caption-delivery-edits.ts';
import { pinCaptionEdition, readCaptionPins } from './caption-delivery-pins.ts';
import { render } from './caption-delivery-render.ts';
import {
  CAPTION_LANGUAGES,
  type CaptionFiles,
  type CaptionLanguage,
  type Cue,
  type Edition,
  type Edits,
  type ScreenCue,
  type SpeechTracks,
} from './caption-delivery-types.ts';

export { parseEditionSpeech, parseSpeech } from './caption-delivery-edits.ts';
export type { CaptionPins } from './caption-delivery-pins.ts';
export { CAPTION_MANIFEST, pinCaptionEdition, readCaptionPins } from './caption-delivery-pins.ts';
export type { CaptionFiles, CaptionLanguage, Cue } from './caption-delivery-types.ts';
export { CAPTION_LANGUAGES } from './caption-delivery-types.ts';

const MS_PER_SECOND = 1000;
const MAX_SCREEN_CAPTIONS = 12;

const verifyScreenCitations = async (
  folder: string,
  slug: string,
  screens: readonly ScreenCue[],
): Promise<void> => {
  for (const cue of screens) {
    const match = /^(film\/[a-z0-9/_.-]+):(\d+)$/iu.exec(cue.source);
    assert.ok(
      match && !(match[1] ?? '').split('/').includes('..'),
      `${slug}: invalid screen citation`,
    );
    const citation = match[1] ?? '';
    const html = await readFile(resolve(folder, citation), 'utf8');
    const line = html.split('\n')[Number(match[2]) - 1];
    assert.ok(line?.includes(cue.ru), `${slug}: screen text changed at ${cue.source}`);
  }
};

interface ParsedSpeech {
  readonly ruBytes: Buffer;
  readonly ru: Cue[];
  readonly en: Cue[];
  readonly he: Cue[];
}

const readEditionSpeech = async (folder: string, slug: string): Promise<ParsedSpeech> => {
  const speechFile = (language: CaptionLanguage): string =>
    resolve(folder, `${slug}${language === 'ru' ? '' : `.${language}`}.vtt`);
  const ruBytes = await readFile(speechFile('ru'));
  const ru = parseSpeech(ruBytes.toString(), speechFile('ru'));
  const en = parseSpeech(await readFile(speechFile('en'), 'utf8'), speechFile('en'));
  const he = parseSpeech(await readFile(speechFile('he'), 'utf8'), speechFile('he'));
  return { ruBytes, ru, en, he };
};

const assertHebrewTiming = (ru: readonly Cue[], he: readonly Cue[], slug: string): void => {
  assert.deepEqual(
    he.map(({ start, end }) => [start, end]),
    ru.map(({ start, end }) => [start, end]),
    `${slug}: HE timing differs from RU`,
  );
};

const baseSpeechTracks = (ru: Cue[], paired: readonly Cue[], he: Cue[]): SpeechTracks => ({
  ru,
  en: ru.map((cue, index) => ({ ...cue, text: paired[index]?.text ?? '' })),
  he,
});

interface DubSpeechRequest {
  readonly folder: string;
  readonly slug: string;
  readonly raw: VideoManifest;
  readonly video: Pick<VideoManifest, 'sha256'>;
  readonly ru: Cue[];
  readonly paired: Cue[];
  readonly he: Cue[];
}

interface DubMatchRequest {
  readonly slug: string;
  readonly starts: number[];
  readonly dub: Cue[];
  readonly ru: Cue[];
  readonly used: Set<Cue>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const readChapterStarts = async (folder: string, slug: string): Promise<number[]> => {
  const chapters: unknown = JSON.parse(
    await readFile(resolve(folder, `${slug}.chapters.json`), 'utf8'),
  );
  assert.ok(Array.isArray(chapters), `${slug}: invalid chapters`);
  const entries: unknown[] = chapters;
  return entries.map((entry) => {
    assert.ok(isRecord(entry) && typeof entry.start === 'number', `${slug}: invalid chapter start`);
    return Math.round(entry.start * MS_PER_SECOND);
  });
};

const matchDubCue = (request: DubMatchRequest, cue: Cue, index: number): Cue => {
  const sourceCue = request.ru[index];
  assert.ok(sourceCue, `${request.slug}: missing dub source cue`);
  const section = chapter(request.starts, sourceCue);
  const matches = request.dub.filter(
    (target) =>
      normalize(target.text) === normalize(cue.text) && chapter(request.starts, target) === section,
  );
  assert.equal(matches.length, 1, `${request.slug}: ambiguous dub cue for ${cue.text}`);
  const match = matches[0];
  assert.ok(match && !request.used.has(match), `${request.slug}: dub cue reused`);
  request.used.add(match);
  return match;
};

const buildDubbedSpeech = async (request: DubSpeechRequest): Promise<SpeechTracks> => {
  const { folder, slug, raw, video, ru, paired, he } = request;
  const enSource = raw.localized?.en;
  assert.ok(enSource?.video?.sha256 === video.sha256 && enSource.captions, `${slug}: unknown dub`);
  const dubBytes = await readFile(resolve(folder, enSource.captions.file));
  verifyVideoAsset(dubBytes, enSource.captions);
  const dub = parseSpeech(dubBytes.toString(), enSource.captions.file);
  const starts = await readChapterStarts(folder, slug);
  assert.equal(dub.length, ru.length, `${slug}: dub cue count`);
  const used = new Set<Cue>();
  const times = paired.map((cue, index) =>
    matchDubCue({ slug, starts, dub, ru, used }, cue, index),
  );
  return {
    ru: times.map((time, index) => ({ ...time, text: ru[index]?.text ?? '' })),
    en: times,
    he: times.map((time, index) => ({ ...time, text: he[index]?.text ?? '' })),
  };
};

interface EditionSource {
  readonly folder: string;
  readonly slug: string;
  readonly raw: VideoManifest;
  readonly duration: number;
  readonly edits: Edits;
  readonly source: ParsedSpeech;
  readonly paired: Cue[];
  readonly dubbed: boolean;
}

const readEditionEdits = async (folder: string, slug: string): Promise<Edits> => {
  const edits = readEdits(
    JSON.parse(await readFile(resolve(folder, 'captions/step1.json'), 'utf8')),
  );
  assert.ok(
    Array.isArray(edits.screen) && edits.screen.length <= MAX_SCREEN_CAPTIONS,
    `${slug}: too many screen captions`,
  );
  await verifyScreenCitations(folder, slug, edits.screen);
  return edits;
};

const loadEditionSource = async (
  root: string,
  manifestFile: string,
  video: Pick<VideoManifest, 'sha256'>,
): Promise<EditionSource> => {
  const folder = resolve(root, dirname(manifestFile));
  const slug = basename(folder);
  const raw = await readVideoManifest(root, { manifest: manifestFile });
  assert.ok(raw.duration, `${slug}: invalid duration`);
  const duration = Math.round(raw.duration * MS_PER_SECOND);
  const edits = await readEditionEdits(folder, slug);
  const source = await readEditionSpeech(folder, slug);
  assertHebrewTiming(source.ru, source.he, slug);
  const paired = pairEnglish({ ru: source.ru, en: source.en, pairs: edits.pairs, slug });
  return {
    folder,
    slug,
    raw,
    duration,
    edits,
    source,
    paired,
    dubbed: video.sha256 !== raw.sha256,
  };
};

interface EditionBuild {
  readonly slug: string;
  readonly dubbed: boolean;
  readonly speech: SpeechTracks;
  readonly screens: ScreenCue[];
  readonly duration: number;
  readonly ruBytes: Buffer;
}

const buildEditionFiles = (build: EditionBuild): Edition => {
  const edition = (language: CaptionLanguage) => ({
    file: `${build.slug}.${build.dubbed ? 'en' : 'ru'}-audio.${language}.vtt`,
    bytes: render({
      speech: build.speech[language],
      screens: build.screens,
      language,
      duration: build.duration,
    }),
  });
  return {
    ru: build.dubbed ? edition('ru') : { file: `${build.slug}.vtt`, bytes: build.ruBytes },
    en: edition('en'),
    he: edition('he'),
  };
};

const editionSpeech = async (
  input: EditionSource,
  video: Pick<VideoManifest, 'sha256'>,
): Promise<SpeechTracks> =>
  input.dubbed
    ? buildDubbedSpeech({
        folder: input.folder,
        slug: input.slug,
        raw: input.raw,
        video,
        ru: input.source.ru,
        paired: input.paired,
        he: input.source.he,
      })
    : baseSpeechTracks(input.source.ru, input.paired, input.source.he);

export async function buildCaptionEdition(
  root: string,
  manifestFile: string,
  video: Pick<VideoManifest, 'sha256'>,
): Promise<Edition> {
  const input = await loadEditionSource(root, manifestFile, video);
  const speech = await editionSpeech(input, video);
  const edited = applySpeechEdits({
    ru: input.source.ru,
    tracks: speech,
    edits: input.edits.speech,
    slug: input.slug,
  });
  return buildEditionFiles({
    slug: input.slug,
    dubbed: input.dubbed,
    speech: edited,
    screens: input.edits.screen,
    duration: input.duration,
    ruBytes: input.source.ruBytes,
  });
}

export async function publishCaptionEdition(
  ...args: readonly [
    root: string,
    manifestFile: string,
    video: Pick<VideoManifest, 'sha256'>,
    target: string,
  ]
): Promise<CaptionFiles | undefined> {
  const [root, manifestFile, video, target] = args;
  const catalog = await readCaptionPins(root);
  if (!catalog) return undefined;
  const pins = catalog[video.sha256];
  assert.ok(pins, `Missing caption edition for ${manifestFile}: ${video.sha256}`);
  const edition = await buildCaptionEdition(root, manifestFile, video);
  assert.deepEqual(pinCaptionEdition(edition), pins, `Caption SHA mismatch for ${manifestFile}`);
  await Promise.all(
    CAPTION_LANGUAGES.map((lang) =>
      writeFile(resolve(target, edition[lang].file), edition[lang].bytes),
    ),
  );
  return { ru: edition.ru.file, en: edition.en.file, he: edition.he.file };
}
