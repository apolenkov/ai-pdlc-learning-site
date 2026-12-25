// Duck receipt: proof that the music ducks under EVERY word of the voiceover, not the chosen ones.
// It is written by the measurer (duck.ts over the stems of one mix run) and checked by sfx-gate.ts. An empty or foreign
// receipt is not proof: it must be tied to the current MP4 and stems and cover all alignment words.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { hasCharacters, isObject, readAs } from '../../json-guards.ts';

interface FileRef {
  path: string;
  sha256: string;
}
interface DuckWord {
  word: string;
  db: number;
}
interface SkippedWord {
  word: string;
  t0: number;
  t1: number;
  reason: string;
}
export interface DuckReceipt {
  mp4: FileRef;
  stems: Record<'voice' | 'sfx' | 'music' | 'music-ducked', FileRef>;
  alignment: FileRef[];
  alignmentWords: number;
  perWord: DuckWord[];
  skipped: SkippedWord[];
  min: number;
  median: number;
  max: number;
  words: number;
}

/**
 * A skip with no music under the word (bus silence) needs no ducking; any other word without a
 * measurement is a hole in the proof.
 */
const MUSIC_SILENT = 'music-silent';
const STEM_KEYS = ['voice', 'sfx', 'music', 'music-ducked'] as const;

const sha256File = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

/** Number of alignment tokens: consecutive non-space characters, as the measurer counts them. */
const countTokens = (al: { characters: string[] }): number => {
  let n = 0;
  let inWord = false;
  for (const ch of al.characters) {
    const space = ch.trim() === '';
    if (!space && !inWord) n++;
    inWord = !space;
  }
  return n;
};

/** WAV peak in dBFS (PCM 16/24/32-bit or float32), across all channels. */
export const wavPeakDb = (path: string): number => {
  const b = readFileSync(path);
  let fmt = 0;
  let bits = 0;
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString('ascii', p, p + 4);
    const size = b.readUInt32LE(p + 4);
    const body = p + 8;
    if (id === 'fmt ') {
      fmt = b.readUInt16LE(body);
      bits = b.readUInt16LE(body + 14);
    } else if (id === 'data') {
      const bytes = bits / 8;
      const end = Math.min(body + size, b.length);
      let peak = 0;
      const peakOf = (i: number): number => {
        if (fmt === 3) return Math.abs(b.readFloatLE(i));
        if (bits === 16) return Math.abs(b.readInt16LE(i) / 32768);
        if (bits === 24) return Math.abs(b.readIntLE(i, 3) / 8388608);
        return Math.abs(b.readInt32LE(i) / 2147483648);
      };
      for (let i = body; i + bytes <= end; i += bytes) {
        const v = peakOf(i);
        if (v > peak) peak = v;
      }
      return 20 * Math.log10(Math.max(peak, 1e-12));
    }
    p = body + size + (size % 2);
  }
  throw new Error(`${path}: нет блока data`);
};

const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const hi = s[mid];
  if (hi === undefined) throw new Error('медиана над пустым массивом');
  if (s.length % 2) return hi;
  const lo = s[mid - 1];
  if (lo === undefined) throw new Error('медиана: нет левого соседа');
  return (lo + hi) / 2;
};

/**
 * Per-word measurements and skips: the numbers are finite and agree with each other and with the
 * alignment word count.
 */
const dbOf = (w: unknown): number => (isObject(w) && typeof w.db === 'number' ? w.db : Number.NaN);

const statsComparable = (per: unknown[], r: Draft): boolean =>
  per.length > 0 && per.every(isObject) && fin(r.min) && fin(r.max) && fin(r.median);

const same = (a: number, b: number): boolean => Math.abs(a - b) <= 0.011;

/** Claimed min/median/max must agree with the per-word measurements. */
function checkStats(per: unknown[], r: Draft, bad: string[]): void {
  if (bad.length > 0 || !statsComparable(per, r)) return;
  const v = per.map(dbOf);
  const claims: [unknown, number][] = [
    [r.min, Math.min(...v)],
    [r.max, Math.max(...v)],
    [r.median, median(v)],
  ];
  if (claims.some(([claim, actual]) => !same(Number(claim), actual)))
    bad.push('min/median/max не совпадают с замерами по словам');
}

function checkWords(r: Draft, bad: string[]): void {
  if (!Array.isArray(r.perWord) || r.perWord.length === 0) bad.push('нет замеров по словам');
  const per: unknown[] = Array.isArray(r.perWord) ? r.perWord : [];
  const skipped: unknown[] = Array.isArray(r.skipped) ? r.skipped : [];
  if (!Array.isArray(r.skipped)) bad.push('нет списка пропусков (допустим пустой)');
  if (per.some((w) => !fin(isObject(w) ? w.db : undefined)))
    bad.push('в замерах не конечные числа');
  if (![r.min, r.median, r.max].every(fin)) bad.push('min/median/max не конечные числа');
  if (r.words !== per.length) bad.push(`words=${String(r.words)} ≠ замеров ${per.length}`);
  checkStats(per, r, bad);
  checkSkipped(skipped, bad);
  if (!fin(r.alignmentWords) || r.alignmentWords <= 0) bad.push('нет числа слов alignment');
  else if (per.length + skipped.length !== r.alignmentWords)
    bad.push(
      `замеров ${per.length} + пропусков ${skipped.length} ≠ слов alignment ${r.alignmentWords}`,
    );
}

/** A skip is named by word, time and reason; a meaningful word is skipped only in music silence. */
function checkSkipped(skipped: unknown[], bad: string[]): void {
  for (const s of skipped) {
    const rec: Record<string, unknown> = isObject(s) ? s : {};
    const word = rec.word;
    const why = typeof rec.reason === 'string' ? rec.reason : 'причина не строка';
    if (typeof word !== 'string' || !fin(rec.t0) || !fin(rec.t1) || !rec.reason)
      bad.push('пропуск без слова, времени или причины');
    else if (/[\p{L}\p{N}]/u.test(word) && rec.reason !== MUSIC_SILENT)
      bad.push(`слово «${word}» не измерено (${why})`);
  }
}

/**
 * alignment: the files are in place, the hashes are unchanged, there are as many tokens as
 * declared.
 */
function checkAlignment(r: Draft, bad: string[]): void {
  const al = Array.isArray(r.alignment) ? r.alignment : [];
  if (!al.length) bad.push('не указаны файлы alignment');
  const tokensOfOne = (f: FileRef): number => {
    const label = `alignment ${String(isObject(f) ? f.path : undefined)}`;
    try {
      if (sha256File(f.path) !== f.sha256) bad.push(`${label}: хеш не совпал`);
      return countTokens(readAs(f.path, hasCharacters));
    } catch {
      bad.push(`${label}: не читается`);
      return 0;
    }
  };
  let tokens = 0;
  for (const f of al) tokens += tokensOfOne(f);
  if (al.length && tokens !== r.alignmentWords)
    bad.push(`в файлах alignment ${tokens} слов, в квитанции ${String(r.alignmentWords)}`);
}

/** Tie to the current video and stems. */
function checkLinks(r: Draft, mp4: string, bad: string[]): void {
  const same = (ref: FileRef | undefined, label: string): void => {
    const target = ref ?? null;
    try {
      if (target === null) bad.push(`${label}: хеш не совпал с файлом`);
      else if (sha256File(target.path) !== target.sha256)
        bad.push(`${label}: хеш не совпал с файлом`);
    } catch {
      bad.push(`${label}: файл не читается`);
    }
  };
  if (!r.mp4) bad.push('квитанция не привязана к MP4');
  else {
    if (r.mp4.sha256 !== sha256File(mp4)) bad.push('квитанция снята с другого MP4');
  }
  for (const k of STEM_KEYS) same(r.stems?.[k], `стем ${k}`);
}

type Draft = Partial<DuckReceipt>;
// Draft fields do not count as verified: each one is checked by the functions above.
const isDraft = (value: unknown): value is Draft => typeof value === 'object' && value !== null;
const isVerified = (_r: Draft, bad: string[]): _r is DuckReceipt => bad.length === 0;

/** Check of the receipt against the video file. An empty problem list — the receipt is accepted. */
export function verifyReceipt(raw: unknown, mp4: string): { problems: string[]; r?: DuckReceipt } {
  if (!isDraft(raw)) return { problems: ['квитанция не объект'] };
  const bad: string[] = [];
  checkWords(raw, bad);
  checkAlignment(raw, bad);
  checkLinks(raw, mp4, bad);
  return isVerified(raw, bad) ? { problems: bad, r: raw } : { problems: bad };
}
