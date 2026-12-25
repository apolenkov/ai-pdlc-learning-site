#!/usr/bin/env node
// Voiceover pause alignment (course-video voiceover rules, D28): one time map for audio and alignment.
// node tools/vo-normalize.ts <in.mp3> <in.alignment.json> <out.mp3> <out.alignment.json>
// Silence (silencedetect −50 dB, ≥30 ms) belongs to the nearest punctuation by alignment (up to 0.3 s):
// the longest at a sentence-end mark (. ! ? …) → 300 ms (corridor 280–320);
// the longest at a comma, colon, dash, quote → 130 ms, if it was longer than 150 ms (corridor 100–150);
// other silences longer than 120 ms (gap outside punctuation, a second one at the same mark) → 100 ms;
// 30–120 ms are natural inter-word, leave them. Speech start — 80 ms of silence, end — 150 ms.
// Alignment is recomputed with the same map: symbols inside the cut silence collapse to the splice point.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { detectSilences, HARD, NEAR, parseSilences, PUNCT } from './vo-gaps.ts';

declare const JSON: { parse(text: string): Alignment; stringify: JSON['stringify'] };

export const SR = 44100;
export const TARGET = { sentence: 0.3, soft: 0.13, off: 0.1, head: 0.08, tail: 0.15 };
const SOFT_KEEP = 0.15; // not longer — the comma corridor holds, leave it

/**
 * Silence operations: [{ start, end, len }] — replace the silence [start, end] with silence of
 * length len (seconds).
 */
export const plan = (silences: Gap[], align: Alignment, first: number, last: number): Op[] => {
  const {
    characters: ch,
    character_start_times_seconds: st,
    character_end_times_seconds: en,
  } = align;
  const ops: Op[] = [];
  const groups = new Map<number, Gap[]>(); // punctuation index → [{ g, d }]
  const distance = (c: string, i: number, mid: number): number => {
    if (!PUNCT.has(c)) return -1;
    const s = st[i];
    const e = en[i];
    if (s !== undefined && mid < s) return s - mid;
    if (e !== undefined && mid > e) return mid - e;
    return 0;
  };
  const nearest = (mid: number): Best | null => {
    let best = null as Best | null;
    ch.forEach((c, i) => {
      const d = distance(c, i, mid);
      if (d < 0) return;
      if (d <= NEAR && (!best || d < best.d)) best = { d, i };
    });
    return best;
  };
  const pushFor = (g: Gap): void => {
    if (g.end <= first + 0.02) {
      ops.push({ start: g.start, end: g.end, len: Math.min(g.end - g.start, TARGET.head) });
      return;
    }
    if (g.start >= last - 0.02) {
      ops.push({ start: g.start, end: g.end, len: Math.min(g.end - g.start, TARGET.tail) });
      return;
    }
    const best = nearest((g.start + g.end) / 2);
    if (best === null) {
      if (g.end - g.start > 0.12) ops.push({ start: g.start, end: g.end, len: TARGET.off });
      return;
    }
    const bucket = groups.get(best.i) ?? [];
    bucket.push(g);
    groups.set(best.i, bucket);
  };
  silences.forEach(pushFor);
  const pushGroup = ([i, list]: [number, Gap[]]): void => {
    list.sort((a, b) => b.end - b.start - (a.end - a.start));
    const [main, ...rest] = list;
    if (main === undefined) return;
    if (HARD.has(ch[i] ?? '')) ops.push({ start: main.start, end: main.end, len: TARGET.sentence });
    else if (main.end - main.start > SOFT_KEEP)
      ops.push({ start: main.start, end: main.end, len: TARGET.soft });
    for (const g of rest)
      if (g.end - g.start > 0.12) ops.push({ start: g.start, end: g.end, len: TARGET.off });
  };
  [...groups].forEach(pushGroup);
  return ops.sort((a, b) => a.start - b.start);
};

/** New time for old t by operations. */
export const mapTime = (ops: Op[], t: number): number => {
  let delta = 0;
  for (const o of ops) {
    if (t >= o.end) delta += o.len - (o.end - o.start);
    else if (t > o.start) return o.start + delta + Math.min(t - o.start, o.len);
    else break;
  }
  return t + delta;
};

export const apply = (pcm: Int16Array, ops: Op[]): Int16Array => {
  const parts = [];
  let pos = 0;
  for (const o of ops) {
    const s = Math.round(o.start * SR),
      e = Math.min(pcm.length, Math.round(o.end * SR));
    parts.push(pcm.subarray(pos, s));
    parts.push(new Int16Array(Math.round(o.len * SR))); // silence of new length (digital zero: the edges are silent anyway)
    pos = e;
  }
  parts.push(pcm.subarray(pos));
  const out = new Int16Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  const fade = Math.round(0.01 * SR);
  for (let i = 0; i < fade && i < out.length; i += 1) {
    const hi = out.length - 1 - i;
    out[i] = Math.round(((out[i] ?? 0) * i) / fade);
    out[hi] = Math.round(((out[hi] ?? 0) * i) / fade);
  }
  return out;
};

export const decode = (file: string): Int16Array => {
  const buf = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-f', 's16le', '-ac', '1', '-ar', String(SR), '-'],
    { maxBuffer: 1 << 29 },
  );
  return new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2);
};
export const encode = (pcm: Int16Array, file: string): void => {
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      's16le',
      '-ac',
      '1',
      '-ar',
      String(SR),
      '-i',
      '-',
      '-b:a',
      '192k',
      file,
    ],
    { input: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength) },
  );
};

export const normalize = (
  inFile: string,
  align: Alignment,
  outFile: string,
): { ops: Op[]; align: Alignment } => {
  const pcm = decode(inFile);
  const total = pcm.length / SR;
  const silences = parseSilences(detectSilences(inFile), total);
  const first = align.character_start_times_seconds[0];
  const last = align.character_end_times_seconds.at(-1);
  if (first === undefined || last === undefined)
    throw new Error('vo-normalize: alignment пуст, некуда ставить паузы');
  const ops = plan(silences, align, first, last);
  encode(apply(pcm, ops), outFile);
  const map = (a: number[]) => a.map((t) => Number(mapTime(ops, t).toFixed(4)));
  return {
    ops,
    align: {
      characters: align.characters,
      character_start_times_seconds: map(align.character_start_times_seconds),
      character_end_times_seconds: map(align.character_end_times_seconds),
    },
  };
};

if (process.argv[2] === '--selftest') {
  const a = {
    characters: ['а', '.', ' ', 'б', ',', ' ', 'в'],
    character_start_times_seconds: [0, 0.3, 0.7, 0.7, 1.0, 1.2, 1.4],
    character_end_times_seconds: [0.3, 0.7, 0.7, 1.0, 1.2, 1.4, 1.7],
  };
  const ops = plan(
    [
      { start: 0.35, end: 0.7 },
      { start: 1.02, end: 1.2 },
      { start: 1.5, end: 1.7 },
    ],
    a,
    0,
    1.9,
  );
  // 350 ms at a period → 300, 180 ms at a comma → 130; 200 ms outside punctuation, not nearby: "v" is far from the mark → 100... but here a comma is nearby (0.3 s) → a second one at the same mark
  assert.equal(ops[0]?.len, TARGET.sentence);
  assert.equal(ops[1]?.len, TARGET.soft);
  assert.ok(mapTime(ops, 0.7) < 0.7 && Math.abs(mapTime(ops, 0.7) - (0.35 + 0.3)) < 1e-9);
  const pcm = new Int16Array(SR);
  assert.equal(apply(pcm, [{ start: 0.2, end: 0.5, len: 0.1 }]).length, SR - Math.round(0.2 * SR));
  console.log('vo-normalize: ok');
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [inFile, inAlign, outFile, outAlign] = process.argv.slice(2);
  if (!inFile || !inAlign || !outFile || !outAlign)
    throw new Error(
      'Использование: node tools/vo-normalize.ts <вход.mp3> <вход.alignment.json> <выход.mp3> <выход.alignment.json>',
    );
  const r = normalize(inFile, JSON.parse(readFileSync(inAlign, 'utf8')), outFile);
  writeFileSync(outAlign, JSON.stringify(r.align));
  const cut = r.ops.reduce((n, o) => n + (o.end - o.start) - o.len, 0);
  console.log(
    `${outFile}: операций ${r.ops.length}, длительность изменена на ${(-cut).toFixed(2)} с`,
  );
}

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}
interface Gap {
  start: number;
  end: number;
}

interface Best {
  d: number;
  i: number;
}
export type Op = Gap & { len: number };
