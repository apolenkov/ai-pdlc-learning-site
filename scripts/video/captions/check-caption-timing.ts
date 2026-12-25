import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

import { storedVideos } from '../player/landing/landing-video.ts';
import { readVideoManifest, sha256, verifyVideoAsset } from '../release/video-manifest.ts';
import {
  buildCaptionEdition,
  type Cue,
  parseEditionSpeech,
  parseSpeech,
  readCaptionPins,
} from './delivery/caption-delivery.ts';

const root = resolve(import.meta.dirname, '../../..');
const requested = new Set(process.argv.slice(2));
interface TimedCharacter {
  character: string;
  start: number;
  end: number;
}
interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}
const normalized = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]/gu, '');
const MS_PER_SECOND = 1000;
/** A cue may start this many ms off the aligned speech and still count as matched. */
const MATCH_WINDOW_MS = 1500;
/** The cue may cover one more word or reach this close to the neighbouring silence. */
const ALIGN_SLACK_MS = 20;
const START_DELTA_MAX_MS = 300;
const END_DELTA_MAX_MS = 500;
const SAMPLE_CUES = 10;
const measure = (ms: number) => Math.round(ms * MS_PER_SECOND);

const replaceTerms = (characters: TimedCharacter[], terms: [string, string][]) => {
  let out = characters;
  for (const [from, to] of terms) {
    const text = out.map(({ character }) => character).join('');
    const rule = new RegExp(`(?<![\\p{L}\\p{N}])${from}(?![\\p{L}\\p{N}])`, 'giu');
    let offset = 0;
    const updated: TimedCharacter[] = [];
    for (const match of text.matchAll(rule)) {
      const first = match.index;
      const next = first + match[0].length;
      const interval = out.slice(first, next);
      const firstMatched = interval.at(0);
      const lastMatched = interval.at(-1);
      assert.ok(firstMatched && lastMatched, `Term ${from}: match falls outside the timeline`);
      updated.push(...out.slice(offset, first));
      for (const character of to.split('')) {
        updated.push({ character, start: firstMatched.start, end: lastMatched.end });
      }
      offset = next;
    }
    out = updated.concat(out.slice(offset));
  }
  return out.filter(({ character }) => normalized(character));
};

const isTerm = (value: unknown): value is [string, string] =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((item: unknown) => typeof item === 'string');

function readAlignment(value: unknown): Alignment {
  assert.ok(value && typeof value === 'object');
  assert.ok('characters' in value && Array.isArray(value.characters));
  assert.ok(
    'character_start_times_seconds' in value && Array.isArray(value.character_start_times_seconds),
  );
  assert.ok(
    'character_end_times_seconds' in value && Array.isArray(value.character_end_times_seconds),
  );
  const characters: unknown[] = value.characters;
  const starts: unknown[] = value.character_start_times_seconds;
  const ends: unknown[] = value.character_end_times_seconds;
  assert.ok(characters.every((c): c is string => typeof c === 'string'));
  assert.ok(starts.every((n): n is number => typeof n === 'number' && Number.isFinite(n)));
  assert.ok(ends.every((n): n is number => typeof n === 'number' && Number.isFinite(n)));
  return { characters, character_start_times_seconds: starts, character_end_times_seconds: ends };
}

async function wordTimeline(folder: string): Promise<TimedCharacter[]> {
  const film = resolve(folder, 'film');
  const index = await readFile(resolve(film, 'index.html'), 'utf8');
  const table: unknown = JSON.parse(await readFile(resolve(film, 'terms.json'), 'utf8'));
  assert.ok(Array.isArray(table), film);
  const terms: unknown[] = table;
  assert.ok(terms.every(isTerm), film);
  const entries: TimedCharacter[] = [];
  for (const tag of index.matchAll(/<audio\b[^>]*>/gu)) {
    const source = /\bsrc="(assets\/vo\/[^"/]+\.mp3)"/u.exec(tag[0])?.[1];
    if (source !== undefined) {
      const offset = Number(/\bdata-start="([^"]+)"/u.exec(tag[0])?.[1]);
      assert.ok(Number.isFinite(offset), source);
      const alignPath = source.replace(/\.mp3$/u, '.alignment.json');
      const alignment = readAlignment(JSON.parse(await readFile(resolve(film, alignPath), 'utf8')));
      const {
        characters,
        character_start_times_seconds: starts,
        character_end_times_seconds: ends,
      } = alignment;
      assert.equal(characters.length, starts.length, alignPath);
      assert.equal(characters.length, ends.length, alignPath);
      const timed = characters.flatMap((character, i) => {
        const start = starts[i];
        const end = ends[i];
        assert.ok(start !== undefined && end !== undefined, `${alignPath}: cue ${i}: no timing`);
        return character.split('').map((unit) => ({
          character: unit,
          start: measure(offset + start),
          end: measure(offset + end),
        }));
      });
      entries.push(...replaceTerms(timed, [...terms, ['ориджин', 'origin']]));
    }
  }
  assert.ok(entries.length, `Missing RU alignment in ${folder}`);
  return entries;
}

function compareRu(cues: Cue[], timeline: TimedCharacter[]) {
  const text = timeline.map(({ character }) => normalized(character)).join('');
  return cues.flatMap((cue, index) => {
    const key = normalized(cue.text);
    assert.ok(key, `Empty normalized cue ${index + 1}`);
    const matches: { start: number; end: number; previousEnd: number; nextStart: number }[] = [];
    for (let i = text.indexOf(key); i >= 0; i = text.indexOf(key, i + 1)) {
      const first = timeline[i];
      const last = timeline[i + key.length - 1];
      assert.ok(first && last, `cue ${index + 1}: match window is outside the timeline`);
      if (
        Math.abs(first.start - cue.start) <= MATCH_WINDOW_MS &&
        Math.abs(last.end - cue.end) <= MATCH_WINDOW_MS
      )
        matches.push({
          start: first.start,
          end: last.end,
          previousEnd: timeline[i - 1]?.end ?? 0,
          nextStart: timeline[i + key.length]?.start ?? Infinity,
        });
    }
    if (matches.length !== 1)
      return [
        {
          cue: index + 1,
          start: cue.start,
          reason: matches.length === 0 ? 'unmatched' : 'ambiguous',
        },
      ];
    const [word] = matches;
    assert.ok(word, `cue ${index + 1}: a single match disappeared`);
    const startDelta = cue.start - word.start;
    const endDelta = cue.end - word.end;
    const includesAllWords = startDelta <= ALIGN_SLACK_MS && endDelta >= -ALIGN_SLACK_MS;
    const inAdjacentSilence =
      cue.start >= word.previousEnd - ALIGN_SLACK_MS && cue.end <= word.nextStart + ALIGN_SLACK_MS;
    return Math.abs(startDelta) > START_DELTA_MAX_MS || Math.abs(endDelta) > END_DELTA_MAX_MS
      ? [
          {
            cue: index + 1,
            start: cue.start,
            reason: includesAllWords && inAdjacentSilence ? 'reading-hold' : 'timing',
            startDelta,
            endDelta,
          },
        ]
      : [];
  });
}

const pins = await readCaptionPins(root);
const reports = [];
const selected = storedVideos().filter(
  ({ manifest }) =>
    requested.size === 0 || requested.has(basename(resolve(root, dirname(manifest)))),
);
for (const { manifest } of selected) {
  const folder = resolve(root, dirname(manifest));
  const film = basename(folder);
  const asset = await readVideoManifest(root, { manifest });
  const ru = parseSpeech(await readFile(resolve(folder, `${film}.vtt`), 'utf8'), film);
  const exceptions = compareRu(ru, await wordTimeline(folder));
  const dub = asset.localized?.en;
  const dubCues = async (): Promise<Cue[]> => {
    if (!dub?.video || !dub.captions) return [];
    const source = await readFile(resolve(folder, dub.captions.file));
    verifyVideoAsset(source, dub.captions);
    const cues = parseSpeech(source.toString(), dub.captions.file);
    const edition = await buildCaptionEdition(root, manifest, dub.video);
    for (const { file, bytes } of Object.values(edition)) {
      const output = parseEditionSpeech(bytes.toString(), file);
      const timing = (items: Cue[]) => items.map(({ start, end }) => [start, end]);
      assert.deepEqual(
        timing(output),
        timing(cues),
        `${film}: ${file} differs from pinned cue times`,
      );
    }
    return cues;
  };
  const en = await dubCues();
  const sample = (cues: Cue[], language: 'ru' | 'en') =>
    cues
      .map((cue, i) => ({
        cue,
        i,
        seed: sha256(Buffer.from(`1185-v1|${film}|${language}|${cue.start}`)),
      }))
      .sort((a, b) => a.seed.localeCompare(b.seed))
      .slice(0, SAMPLE_CUES)
      .map(({ cue, i }) => ({ cue: i + 1, start: cue.start }));
  reports.push({
    film,
    ru: {
      total: ru.length,
      alignmentMatched:
        ru.length -
        exceptions.filter((item) => item.reason === 'unmatched' || item.reason === 'ambiguous')
          .length,
      exceptions,
      sample: sample(ru, 'ru'),
    },
    en: {
      total: en.length,
      evidence: en.length ? 'проверено по репликам' : 'русская озвучка',
      sample: sample(en, 'en'),
    },
    pinned: Boolean(pins?.[asset.sha256]) && (!dub?.video || Boolean(pins?.[dub.video.sha256])),
  });
}
assert.ok(reports.length > 0, 'No published films selected');
console.log(JSON.stringify(reports, null, 2));
