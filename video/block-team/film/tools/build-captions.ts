#!/usr/bin/env node
// Recomputes subtitles, transcript and chapters of the final video with title cards.
//   node tools/build-captions.ts
// Input: scenes.json (order and durations, title cards kind: "title") and assets/vo/scene-N.alignment.json.
// Output: renders/block-team.srt, .vtt (player track), .transcript.txt, .chapters.json (start = card start, speechStart = scene start).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
const R = `${root}/renders/block-team`;
mkdirSync(dirname(R), { recursive: true });
const terms: [string, string][] = JSON.parse(readFileSync(`${root}/terms.json`, 'utf8'));
// voiceover is recorded in Russian, in subtitles as on the pages (terms.json)
// a short preposition does not stay at the end of a subtitle line: non-breaking space after it
const backSub = (s: string) =>
  terms
    .reduce(
      (acc, [from, to]) =>
        acc.replace(new RegExp(`(?<![\\p{L}\\p{N}])${from}(?![\\p{L}\\p{N}])`, 'giu'), to),
      s,
    )
    .replace(
      /(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|от|по|на|до|за|из|и|а|я)[ \t]+/giu,
      '$1\u00a0',
    );
const manifest: Scene[] = JSON.parse(readFileSync(`${root}/scenes.json`, 'utf8'));
type SceneRow = Exclude<Scene, { kind: 'title' }> & {
  oldStart: number;
  speechStart: number;
  titleStart: number;
  end: number;
  titleDur: number;
};

// per scene: old start (without title cards), new speech start and title cards
const { rows: scenes, newT: total } = manifest.reduce<{
  oldT: number;
  newT: number;
  title: { start: number; d: number } | null;
  rows: SceneRow[];
}>(
  (acc, s) => {
    if (s.kind === 'title') {
      const add = s.overlay ? 0 : s.duration;
      return {
        oldT: acc.oldT,
        newT: acc.newT + add,
        title: { start: acc.newT, d: add },
        rows: acc.rows,
      };
    }
    return {
      oldT: acc.oldT + s.duration,
      newT: acc.newT + s.duration,
      title: null,
      rows: [
        ...acc.rows,
        {
          ...s,
          oldStart: acc.oldT,
          speechStart: acc.newT,
          titleStart: acc.title ? acc.title.start : acc.newT,
          end: acc.newT + s.duration,
          titleDur: acc.title ? acc.title.d : 0,
        },
      ],
    };
  },
  { oldT: 0, newT: 0, title: null, rows: [] },
);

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
  // a sentence ends at .!?… plus closing quotes when the next char is whitespace or the text end
  const bounds: number[] = [];
  for (const m of text.matchAll(/[.!?…][»"”')]*/gu)) {
    const end = m.index + m[0].length - 1;
    if (end === text.length - 1 || /\s/.test(text[end + 1] ?? '')) bounds.push(end);
  }
  const out: Span[] = [];
  let start = 0;
  for (const end of bounds) {
    out.push([start, end]);
    start = end + 1;
  }
  if (text.slice(start).trim()) out.push([start, text.length - 1]);
  return out.map((span): Span => {
    const [from, to] = span;
    let a = from;
    let b = to;
    while (a < b && /\s/.test(text[a] ?? '')) a += 1;
    while (b > a && /\s/.test(text[b] ?? '')) b -= 1;
    return [a, b];
  });
}
const commaCand = (text: string, k: number): boolean =>
  ',:;'.includes(text[k] ?? '') && text[k + 1] === ' ';
const dashCand = (text: string, k: number): boolean =>
  text[k] === ' ' && text[k + 1] === '—' && text[k + 2] === ' ';
function splitCands(text: string, a: number, b: number): Span[] {
  const cands: Span[] = [];
  for (let k = a; k < b; k++) {
    if (commaCand(text, k)) cands.push([k, k + 2]);
    else if (dashCand(text, k)) cands.push([k - 1, k + 1]);
  }
  return cands;
}
function bestSplit(text: string, a: number, b: number) {
  return splitCands(text, a, b).reduce<{ le: number; rs: number; sc: number } | undefined>(
    (best, [le, rs]) => {
      if (le - a + 1 < 10 || b - rs + 1 < 10) return best;
      const sc = Math.abs(le - a + 1 - (b - rs + 1));
      return best === undefined || sc < best.sc ? { le, rs, sc } : best;
    },
    undefined,
  );
}
function splitSpan(text: string, span: Span, max: number): Span[] {
  const [a, b] = span;
  if (b - a + 1 <= max) return [[a, b]];
  const best = bestSplit(text, a, b);
  if (best !== undefined)
    return splitSpan(text, [a, best.le], max).concat(splitSpan(text, [best.rs, b], max));
  let k = a + Math.floor((b - a) / 2);
  while (k > a && text[k] !== ' ') k--;
  return splitSpan(text, [a, k - 1], max).concat(splitSpan(text, [k + 1, b], max));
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
interface Cue {
  sc: SceneRow;
  a: number;
  z: number;
  text: string;
}
// a line that cannot fit in 2 lines (long words) is split in half
const splitToFit = (text: string, a: number, b: number): Span[] => {
  const fits = (pa: number, pb: number): boolean => {
    try {
      wrap(text.slice(pa, pb + 1));
      return true;
    } catch {
      return false;
    }
  };
  return splitSpan(text, [a, b], MAX_CUE).flatMap<Span>(([pa, pb]) =>
    fits(pa, pb) ? [[pa, pb]] : splitSpan(text, [pa, pb], Math.ceil((pb - pa + 1) / 2)),
  );
};
const spanCues = (sc: SceneRow, text: string, al: Alignment): Cue[] => {
  const st = al.character_start_times_seconds;
  const en = al.character_end_times_seconds;
  const mine: Cue[] = [];
  for (const [a, b] of sentenceSpans(text)) {
    const parts = splitToFit(text, a, b);
    parts.forEach(([pa, pb], i) =>
      mine.push({
        sc,
        a: sc.speechStart + (sc.audioHead ?? 0) + (st[pa] ?? Number.NaN),
        z:
          sc.speechStart +
          (sc.audioHead ?? 0) +
          (i < parts.length - 1
            ? (st[parts[i + 1]?.[0] ?? -1] ?? Number.NaN)
            : (en[pb] ?? Number.NaN) + HOLD),
        text: wrap(backSub(text.slice(pa, pb + 1))),
      }),
    );
  }
  return mine.map((c, i) => {
    const next = mine[i + 1];
    return next === undefined ? c : { ...c, z: Math.min(c.z, next.a - 0.02) };
  });
};
const sceneCues = (sc: SceneRow): Cue[] => {
  if (!sc.audio) return [];
  const alf = `${root}/assets/vo/scene-${sc.n}.alignment.json`;
  if (!existsSync(alf)) return []; // voiceover not prepared yet
  const al: Alignment = JSON.parse(readFileSync(alf, 'utf8'));
  const text = al.characters
    .join('')
    .replace(/(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|от|по|на|до|за|из|и|а|я)[ \t]+/giu, (m) =>
      m.replace(/[ \t]+$/, '\u00a0'),
    );
  return spanCues(sc, text, al);
};
const cues = scenes.flatMap(sceneCues);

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
  const head = s.n === 0 || s.step == null ? `Сцена ${s.n}` : `Сцена ${s.n} (часть ${s.step})`;
  if (s.titleDur)
    lines.push(
      `== Заставка перед сценой ${s.n} [${s.chapter}] ${mmss(s.titleStart)}–${mmss(s.speechStart)} ==`,
      '(без озвучки)',
      '',
    );
  lines.push(`== ${head}: ${s.title} [${s.chapter}] ${mmss(s.speechStart)}–${mmss(s.end)} ==`);
  const cs = cues.filter((c) => c.sc === s);
  lines.push(...(cs.length ? cs.map((c) => `[${mmss(c.a)}] ${c.text}`) : ['(без озвучки)']), '');
}
writeFileSync(`${R}.transcript.txt`, lines.join('\n'));

// Intro before the first part: a player without a chapter would show "Part 1" from 0:00.
const parts = scenes
  .filter((s) => s.step != null)
  .map((s) => ({
    n: s.n,
    title: s.title,
    step: s.step,
    chapter: s.chapter,
    start: +s.titleStart.toFixed(2),
    titleStart: +s.titleStart.toFixed(2),
    speechStart: +s.speechStart.toFixed(2),
    end: +s.end.toFixed(2),
  }));
const [firstPart] = parts;
if (firstPart === undefined)
  throw new Error('scenes.json: нет ни одной части со step — не из чего построить интро');
const intro = {
  n: 0,
  title: 'Вступление',
  step: null,
  chapter: 'Вступление',
  start: 0,
  titleStart: 0,
  speechStart: 0,
  end: firstPart.start,
};
writeFileSync(`${R}.chapters.json`, JSON.stringify([intro, ...parts], null, 2) + '\n');
console.log(`сцен ${scenes.length}, реплик ${cues.length}, ${total.toFixed(1)} с`);
