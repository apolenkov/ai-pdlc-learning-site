#!/usr/bin/env node
// Subtitles, transcript and nine landing-pdlc chapters from the normalized alignment
//   node tools/build-captions.ts
// Input: scenes.json and assets/vo/scene-N.alignment.json
// Output: ../landing-pdlc.srt, .vtt, .transcript.txt, .chapters.json
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Span = [number, number];
type Scene = ({ kind: 'title' } | { kind?: undefined; n: number | string }) & {
  duration: number;
  overlay?: boolean;
  audio?: string | null;
  audioHead?: number;
  step?: number | null;
  chapter: string;
  title: string;
};
interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const R = `${root}/../landing-pdlc`;
mkdirSync(dirname(R), { recursive: true });
const manifest = JSON.parse<Scene[]>(readFileSync(`${root}/scenes.json`, 'utf8')).filter(
  (scene: Scene) => scene.kind !== 'title',
);
assert.deepEqual(
  manifest.map((scene) => scene.n),
  Array.from({ length: 9 }, (_, i) => i + 1),
  'Нужны девять основных сцен',
);
let total = 0;
const scenes = manifest.map((scene) => {
  const start = total;
  total += scene.duration;
  return { ...scene, speechStart: start, titleStart: start, end: total };
});

const ts = (t: number, sep: string) => {
  const ms = Math.round(t * 1000),
    h = Math.floor(ms / 3600000),
    m = Math.floor(ms / 60000) % 60,
    s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms % 1000).padStart(3, '0')}`;
};
const mmss = (t: number) =>
  `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// cues are built from the voiceover (assets/vo/scene-N.alignment.json) with the same split rules as Kit.subtitles,
// but with a screen limit: cue ≤ 2 lines of ≤ 42 chars so nothing goes off-frame
const MAX_LINE = 42,
  MAX_CUE = 80,
  HOLD = 0.35;
function sentenceSpans(text: string): Span[] {
  const out: Span[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (!'.!?…'.includes(text[i]!)) continue;
    let j = i;
    while (j + 1 < text.length && '»"”\')'.includes(text[j + 1]!)) j++;
    if (j === text.length - 1 || /\s/.test(text[j + 1]!)) {
      out.push([start, j]);
      start = j + 1;
      i = j;
    }
  }
  if (text.slice(start).trim()) out.push([start, text.length - 1]);
  return out.map(([a, b]) => {
    while (/\s/.test(text[a]!)) a++;
    while (/\s/.test(text[b]!)) b--;
    return [a, b];
  });
}
function splitSpan(text: string, a: number, b: number, max: number): Span[] {
  if (b - a + 1 <= max) return [[a, b]];
  const cands: Span[] = [];
  for (let k = a; k < b; k++) {
    if (',:;'.includes(text[k]!) && text[k + 1] === ' ') cands.push([k, k + 2]);
    else if (text[k] === ' ' && text[k + 1] === '—' && text[k + 2] === ' ')
      cands.push([k - 1, k + 1]);
  }
  let best = null;
  for (const [le, rs] of cands) {
    const l = le - a + 1,
      r = b - rs + 1;
    if (l < 10 || r < 10) continue;
    const sc = Math.abs(l - r);
    if (!best || sc < best.sc) best = { le, rs, sc };
  }
  if (!best) {
    let k = a + Math.floor((b - a) / 2);
    while (k > a && text[k] !== ' ') k--;
    best = { le: k - 1, rs: k + 1 };
  }
  return splitSpan(text, a, best.le, max).concat(splitSpan(text, best.rs, b, max));
}
function wrap(t: string) {
  if (t.length <= MAX_LINE) return t;
  const mid = t.length / 2;
  const cand = (re: RegExp, slack = 0) =>
    [...t.matchAll(re)]
      .map((m) => m.index)
      .filter((i) => i <= MAX_LINE + slack && t.length - i - 1 <= MAX_LINE + slack)
      .sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0];
  const sp = cand(/ /g) ?? cand(/ /g, 2) ?? cand(/\u00a0/g); // slack: 2 chars over the limit instead of a dangling preposition; then a break at the non-breaking space
  if (sp == null) throw new Error(`Реплику не удалось уложить в 2 строки по ${MAX_LINE}: ${t}`);
  return `${t.slice(0, sp)}\n${t.slice(sp + 1)}`;
}
const cues = [];
for (const sc of scenes) {
  const alf = `${root}/assets/vo/scene-${sc.n}.alignment.json`;
  const al: Alignment = JSON.parse(readFileSync(alf, 'utf8'));
  const text = al.characters
      .join('')
      .replace(/(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|от|по|на|до|за|из)[ \t]+/giu, (m) =>
        m.replace(/[ \t]+$/, '\u00a0'),
      ),
    st = al.character_start_times_seconds,
    en = al.character_end_times_seconds;
  const mine: { sc: typeof sc; a: number; z: number; text: string }[] = [];
  for (const [a, b] of sentenceSpans(text)) {
    const parts = splitSpan(text, a, b, MAX_CUE);
    parts.forEach(([pa, pb], i) =>
      mine.push({
        sc,
        a: sc.speechStart + st[pa]!,
        z: sc.speechStart + (i < parts.length - 1 ? st[parts[i + 1]![0]]! : en[pb]! + HOLD),
        text: wrap(text.slice(pa, pb + 1)),
      }),
    );
  }
  mine.forEach((c, i) => {
    c.z = Math.min(c.z, sc.end, mine[i + 1] ? mine[i + 1]!.a - 0.02 : sc.end);
    assert.ok(
      Number.isFinite(c.a) && c.a >= sc.speechStart && c.z > c.a && c.z <= sc.end,
      `Субтитр вышел за сцену ${sc.n}`,
    );
    assert.ok(
      c.text.split('\n').length <= 2 &&
        c.text.split('\n').every((line) => line.length <= MAX_LINE + 2),
      'Субтитр не помещается в кадре',
    );
  });
  cues.push(...mine);
}

writeFileSync(
  `${R}.srt`,
  cues.map((c, i) => `${i + 1}\n${ts(c.a, ',')} --> ${ts(c.z, ',')}\n${c.text}\n`).join('\n'),
);
writeFileSync(
  `${R}.vtt`,
  `WEBVTT\n\n${cues.map((c) => `${ts(c.a, '.')} --> ${ts(c.z, '.')}\n${c.text}\n`).join('\n')}`,
);

const lines = [];
for (const s of scenes) {
  lines.push(`== ${s.title} ${mmss(s.speechStart)}–${mmss(s.end)} ==`);
  const cs = cues.filter((c) => c.sc === s);
  lines.push(...(cs.length ? cs.map((c) => `[${mmss(c.a)}] ${c.text}`) : ['(без озвучки)']), '');
}
writeFileSync(`${R}.transcript.txt`, lines.join('\n'));

// Nine titles from the script, no artificial intro and no part counters
const chapters = scenes.map((s) => ({
  n: s.n,
  title: s.title,
  step: null,
  chapter: s.chapter,
  start: +s.titleStart.toFixed(2),
  titleStart: +s.titleStart.toFixed(2),
  speechStart: +s.speechStart.toFixed(2),
  end: +s.end.toFixed(2),
}));
writeFileSync(`${R}.chapters.json`, JSON.stringify(chapters, null, 2) + '\n');
console.log(`сцен ${scenes.length}, реплик ${cues.length}, ${total.toFixed(1)} с`);
