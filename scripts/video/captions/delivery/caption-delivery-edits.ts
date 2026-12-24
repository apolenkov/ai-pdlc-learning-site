import assert from 'node:assert/strict';

import {
  type Cue,
  type Edits,
  type ScreenCue,
  type SpeechEdit,
  type SpeechEdits,
  type SpeechTracks,
  TRANSLATED_LANGUAGES,
  type TranslatedLanguage,
} from './caption-delivery-types.ts';

const TIMING = /^(\d{2}:[0-5]\d:[0-5]\d\.\d{3}) --> (\d{2}:[0-5]\d:[0-5]\d\.\d{3})$/u;
const MS_PER_SECOND = 1000;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;
const STAMP_START = 11;
const STAMP_END = 23;

const milliseconds = (value: string): number => {
  const parts = value.split(':').map(Number);
  return Math.round(
    (Number(parts[0]) * SECONDS_PER_HOUR +
      Number(parts[1]) * SECONDS_PER_MINUTE +
      Number(parts[2])) *
      MS_PER_SECOND,
  );
};
const stamp = (value: number): string =>
  new Date(value).toISOString().slice(STAMP_START, STAMP_END);
export const normalize = (value: string): string =>
  value.normalize('NFC').replace(/\s+/gu, ' ').trim();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const readScreenRow = (row: unknown): ScreenCue => {
  assert.ok(isRecord(row), 'Invalid screen caption');
  const { id, start, end, source, ru, en, he } = row;
  assert.ok(typeof start === 'number' && typeof end === 'number', 'Invalid screen interval');
  assert.ok(typeof id === 'string' && typeof source === 'string', 'Invalid screen identifier');
  assert.ok(
    typeof ru === 'string' && typeof en === 'string' && typeof he === 'string',
    'Invalid screen text',
  );
  return { id, start, end, source, ru, en, he };
};

const readScreenCues = (value: Record<string, unknown>): ScreenCue[] => {
  assert.ok(Array.isArray(value.screen), 'Invalid caption edits');
  const rows: unknown[] = value.screen;
  return rows.map(readScreenRow);
};

const readPair = (pair: unknown): { ru: string; en: string } => {
  assert.ok(
    isRecord(pair) && typeof pair.ru === 'string' && typeof pair.en === 'string',
    'Invalid speech pair',
  );
  return { ru: pair.ru, en: pair.en };
};

const readPairs = (pairRows: unknown): Edits['pairs'] => {
  assert.ok(isRecord(pairRows), 'Invalid speech pairs');
  const entries: [string, { ru: string; en: string }][] = Object.entries(pairRows).map(
    ([start, pair]) => [start, readPair(pair)],
  );
  return Object.fromEntries(entries);
};

const readSpeechAlternative = (id: string, language: string, edit: unknown): SpeechEdit => {
  assert.ok(
    (language === 'en' || language === 'he') &&
      isRecord(edit) &&
      typeof edit.before === 'string' &&
      normalize(edit.before) &&
      typeof edit.text === 'string' &&
      edit.text.split('\n').every((line) => line.trim()) &&
      !/[\r<>]/u.test(edit.text) &&
      !edit.text.includes('-->'),
    `Invalid speech edit ${id}/${language}`,
  );
  return { before: edit.before, text: edit.text };
};

const readSpeechRow = (
  id: string,
  row: unknown,
): Partial<Record<TranslatedLanguage, SpeechEdit>> => {
  assert.ok(isRecord(row) && Object.keys(row).length > 0, `Invalid speech edit ${id}`);
  const entries: [string, SpeechEdit][] = Object.entries(row).map(([language, edit]) => [
    language,
    readSpeechAlternative(id, language, edit),
  ]);
  return Object.fromEntries(entries);
};

const readSpeech = (speechRows: unknown): SpeechEdits => {
  assert.ok(isRecord(speechRows), 'Invalid speech edits');
  const entries: [string, Partial<Record<TranslatedLanguage, SpeechEdit>>][] = Object.entries(
    speechRows,
  ).map(([id, row]) => [id, readSpeechRow(id, row)]);
  return Object.fromEntries(entries);
};

export function readEdits(value: unknown): Edits {
  assert.ok(isRecord(value), 'Invalid caption edits');
  return {
    screen: readScreenCues(value),
    pairs: readPairs(value.pairs ?? {}),
    speech: readSpeech(value.speech ?? {}),
  };
}

export function parseSpeech(contents: string, name: string): Cue[] {
  const [header, ...blocks] = contents.trim().split(/\r?\n\s*\r?\n/u);
  assert.equal(header, 'WEBVTT', name);
  assert.ok(blocks.length > 0, `${name}: no speech cues`);
  return blocks.map((block) => {
    const lines = block.split(/\r?\n/u);
    const index = lines.findIndex((line) => TIMING.test(line));
    const match = index < 0 ? null : TIMING.exec(lines[index] ?? '');
    assert.ok(match && index <= 1 && index < lines.length - 1, `${name}: malformed cue`);
    return {
      start: milliseconds(match[1] ?? ''),
      end: milliseconds(match[2] ?? ''),
      text: lines.slice(index + 1).join('\n'),
    };
  });
}

export function parseEditionSpeech(contents: string, name: string): Cue[] {
  return parseSpeech(
    contents
      .split(/\r?\n\s*\r?\n/u)
      .filter((block) => !block.startsWith('screen-'))
      .join('\n\n'),
    name,
  );
}

export const checkSpeech = (cues: Cue[], duration: number, name: string): void => {
  let end = 0;
  for (const cue of cues) {
    assert.ok(
      cue.start >= end && cue.end > cue.start && cue.end <= duration,
      `${name}: invalid time ${stamp(cue.start)}`,
    );
    end = cue.end;
  }
};

const byInterval = (cues: Cue[]): Map<string, Cue> =>
  new Map(cues.map((cue) => [`${cue.start}:${cue.end}`, cue]));

export const chapter = (starts: number[], cue: Cue): number => {
  const next = starts.findIndex((start) => start > cue.start);
  const i = (next < 0 ? starts.length : next) - 1;
  const nextStart = starts[i + 1];
  assert.ok(
    i >= 0 && (nextStart === undefined || cue.end <= nextStart),
    `Cue crosses chapter at ${stamp(cue.start)}`,
  );
  return i;
};

interface PairRequest {
  readonly ru: Cue[];
  readonly en: Cue[];
  readonly pairs: Edits['pairs'];
  readonly slug: string;
}

export function pairEnglish({ ru, en, pairs, slug }: PairRequest): Cue[] {
  const intervals = byInterval(en);
  const used = new Set<Cue>();
  const matched = ru.map((cue) => {
    const alias = pairs[String(cue.start)];
    let match: Cue | undefined;
    if (alias) {
      assert.equal(normalize(cue.text), alias.ru, `${slug}: wrong RU anchor ${cue.start}`);
      const candidates = en.filter((candidate) => normalize(candidate.text) === alias.en);
      assert.equal(candidates.length, 1, `${slug}: ambiguous EN anchor ${cue.start}`);
      match = candidates[0];
    } else {
      match = intervals.get(`${cue.start}:${cue.end}`);
    }
    assert.ok(match && !used.has(match), `${slug}: unpaired RU cue ${stamp(cue.start)}`);
    used.add(match);
    return match;
  });
  assert.equal(used.size, en.length, `${slug}: unmatched EN cue`);
  return matched;
}

interface SpeechEditTarget {
  readonly id: string;
  readonly index: number;
  readonly language: TranslatedLanguage;
  readonly edit: SpeechEdit | undefined;
}

const editLanguageTrack = (
  tracks: SpeechTracks,
  target: SpeechEditTarget,
  slug: string,
): SpeechTracks => {
  const edit = target.edit;
  if (!edit) return tracks;
  const cue = tracks[target.language][target.index];
  assert.ok(cue, `${slug}: unknown speech cue ${target.id}/${target.language}`);
  assert.equal(
    normalize(cue.text),
    normalize(edit.before),
    `${slug}: source changed for speech edit ${target.id}/${target.language}`,
  );
  const changed = tracks[target.language].map((item, at) =>
    at === target.index ? { ...cue, text: edit.text } : item,
  );
  return { ...tracks, [target.language]: changed };
};

interface SpeechEditRequest {
  readonly ru: Cue[];
  readonly tracks: SpeechTracks;
  readonly edits: SpeechEdits;
  readonly slug: string;
}

export function applySpeechEdits({ ru, tracks, edits, slug }: SpeechEditRequest): SpeechTracks {
  const indices = new Map(ru.map((cue, index) => [`speech-${cue.start}`, index]));
  let result = tracks;
  for (const [id, alternatives] of Object.entries(edits)) {
    const index = indices.get(id);
    assert.ok(index !== undefined, `${slug}: unknown speech edit ${id}`);
    for (const language of TRANSLATED_LANGUAGES) {
      result = editLanguageTrack(
        result,
        { id, index, language, edit: alternatives[language] },
        slug,
      );
    }
  }
  return result;
}
