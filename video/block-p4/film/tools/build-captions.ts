#!/usr/bin/env node
// Recomputes subtitles, transcript and chapters of the final video with title cards.
//   node tools/build-captions.ts
// Input: scenes.json (order and durations, title cards kind: "title") and assets/vo/scene-N.alignment.json.
// Output: renders/block-p4.srt, .vtt (player track), .transcript.txt, .chapters.json (start = bumper start, speechStart = scene start).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Span = [number, number];
interface SceneBase {
  duration: number;
  overlay?: boolean;
  audio?: string | null;
  audioHead?: number;
  step?: number | null;
  chapter: string;
  title: string;
  id?: string;
  of?: number;
  tail?: boolean;
}
type TitleCard = SceneBase & { kind: 'title'; n?: never };
type SpokenScene = SceneBase & { kind?: undefined; n: number | string };
type Scene = TitleCard | SpokenScene;
type FilmScene = SpokenScene & {
  oldStart: number;
  speechStart: number;
  titleStart: number;
  end: number;
  titleDur: number;
};
type TailTitleCard = TitleCard & { id: string; of: number };
interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}
interface Cue {
  sc: FilmScene;
  a: number;
  z: number;
  text: string;
  spokenEnd: number;
}

declare const JSON: {
  parse<T>(text: string, reviver?: (key: string, value: T) => T): T;
  stringify: JSON['stringify'];
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const R = `${root}/renders/block-p4`;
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
    .replace(/(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|от|по|на|до|за|из)[ \t]+/giu, '$1\u00a0');
const manifest: Scene[] = JSON.parse(readFileSync(`${root}/scenes.json`, 'utf8'));
const hasSceneNumber = (
  scene: { readonly n?: number | string },
  title: { readonly of?: number },
): boolean => typeof scene.n === 'number' && typeof title.of === 'number' && scene.n === title.of;

// per scene: old start (without title cards), new speech start and title cards
type Pending = null | { start: number; d: number };
interface WalkState {
  old: number;
  news: number;
  pending: Pending;
}
const titleStep = (s: TitleCard, w: WalkState): WalkState => ({
  old: w.old,
  news: s.overlay ? w.news : w.news + s.duration,
  pending: { start: w.news, d: s.overlay ? 0 : s.duration },
});
const spokenAt = (s: SpokenScene, w: WalkState): FilmScene => ({
  ...s,
  oldStart: w.old,
  speechStart: w.news,
  titleStart: w.pending ? w.pending.start : w.news,
  end: w.news + s.duration,
  titleDur: w.pending ? w.pending.d : 0,
});
const buildScenes = (items: Scene[]): { scenes: FilmScene[]; total: number } => {
  const scenes: FilmScene[] = [];
  const last = items.reduce<WalkState>(
    (w, item) => {
      if (item.kind === 'title') return titleStep(item, w);
      scenes.push(spokenAt(item, w));
      return { old: w.old + item.duration, news: w.news + item.duration, pending: null };
    },
    { old: 0, news: 0, pending: null },
  );
  return { scenes, total: last.news };
};
const { scenes, total } = buildScenes(manifest);

// R2: exactly two tail titles (t2/t4) land on the tail of the previous scene; their visual interval
// starts duration before the speech start. The last line of the previous block ends at the same point.
// All checks before any writes; the config must match, otherwise STOP.
interface Tail {
  titleId: string;
  visualStart: number;
  previousCue?: {
    originalStart: number;
    originalEnd: number;
    trimmedEnd: number;
    wordCount: number;
    text: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}
const PLAN: {
  format: number;
  headSeconds?: number;
  filmSeconds: number;
  cueCount: number;
  clock?: Record<string, number>;
  chaptersVoiceStarts: number[];
  tails: Tail[];
  [key: string]: unknown;
} = JSON.parse(readFileSync(`${root}/tools/vo-tail-plan.json`, 'utf8'));
const HEAD: number = PLAN.headSeconds ?? 0; // author's film head: added only when writing times, checks run against the map without the head
const fail: (msg: string) => never = (msg) => {
  throw new Error(`build-captions: ${msg}; файлы субтитров не изменены`);
};
const finite = (value: unknown, field: string) => {
  if (typeof value !== 'number' || !Number.isFinite(value))
    fail(`${field}: требуется конечное число (number)`);
  return value;
};
if (PLAN.format !== 1) fail('vo-tail-plan.json: неизвестный format'); // film duration comes from the accepted plan (cross-checked against the map below)
finite(total, 'computedFilmSeconds');
if (Math.abs(total - PLAN.filmSeconds) > 1e-9)
  fail(`длительность ${total} != ${PLAN.filmSeconds} с`);
const tailTitles = manifest.filter(
  (s): s is TailTitleCard => s.kind === 'title' && s.tail === true,
);
if (tailTitles.length !== 2 || tailTitles.map((s) => s.id).join(',') !== 't2,t4')
  fail('ожидаются ровно два tail-титра t2,t4');
if (PLAN.tails.length !== 2) fail('vo-tail-plan.json: ожидаются ровно два tail-плана');
// Required static facts must never pass comparisons as undefined, NaN or numeric strings.
for (const field of ['filmSeconds', 'titleDurationSeconds', 'cueCount']) finite(PLAN[field], field);
for (const field of ['indexDurationRoundingSeconds', 'oneDecodedSampleSeconds'])
  finite(PLAN.clock?.[field], `clock.${field}`);
if (PLAN.chaptersVoiceStarts.length !== 2) fail('chaptersVoiceStarts: требуются две границы');
PLAN.chaptersVoiceStarts.forEach((value, i) => finite(value, `chaptersVoiceStarts[${i}]`));
for (const i of PLAN.tails.keys()) {
  for (const field of [
    'of',
    'visualStart',
    'visualEnd',
    'previousSceneStart',
    'previousIndexAudioDataDuration',
    'previousHtmlAudioDuration',
    'previousDecodedDuration',
    'previousAlignmentSpokenEnd',
    'previousConservativeEnd',
    'previousReadDeadline',
  ])
    finite(PLAN.tails[i]?.[field], `tails[${i}].${field}`);
  for (const field of [
    'originalStart',
    'originalEnd',
    'trimmedEnd',
    'wordCount',
    'neededSeconds',
    'availableSeconds',
  ])
    finite(PLAN.tails[i]?.previousCue?.[field], `tails[${i}].previousCue.${field}`);
}
const trimPlan = new Map(PLAN.tails.map((t) => [t.titleId, t]));

const ts = (t: number, sep: string) => {
  const ms = Math.round((t + HEAD) * 1000),
    h = Math.floor(ms / 3600000),
    m = Math.floor(ms / 60000) % 60,
    s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms % 1000).padStart(3, '0')}`;
};
const mmss = (t0: number) => {
  const t = t0 + HEAD;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`;
};

// cues are built from the voiceover (assets/vo/scene-N.alignment.json) with the same split rules as Kit.subtitles,
// but with a screen limit: cue ≤ 2 lines of ≤ 42 chars so nothing goes off-frame
const MAX_LINE = 42,
  MAX_CUE = 80,
  HOLD = 0.35;
const sentenceEndAt = (text: string, i: number): number => {
  if (!'.!?…'.includes(text.charAt(i))) return -1;
  let j = i;
  while (j + 1 < text.length && '»"”\')'.includes(text.charAt(j + 1))) j++;
  return j === text.length - 1 || /\s/.test(text.charAt(j + 1)) ? j : -1;
};
function sentenceSpans(text: string): Span[] {
  const out: Span[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const end = sentenceEndAt(text, i);
    if (end >= 0) {
      out.push([start, end]);
      start = end + 1;
      i = end;
    }
  }
  if (text.slice(start).trim()) out.push([start, text.length - 1]);
  return out.map((span): Span => {
    let [a, b] = span;
    while (/\s/.test(text.charAt(a))) a++;
    while (/\s/.test(text.charAt(b))) b--;
    return [a, b];
  });
}
const candidateAt = (text: string, k: number): [number, number, boolean?] | null => {
  if (',:;'.includes(text.charAt(k)) && text[k + 1] === ' ') return [k, k + 2];
  if (text[k] === ' ' && text[k + 1] === '—' && text[k + 2] === ' ') return [k - 1, k + 1, true];
  return null;
};
const splitCandidates = (text: string, a: number, b: number): [number, number, boolean?][] => {
  const cands: [number, number, boolean?][] = [];
  for (let k = a; k < b; k++) {
    const c = candidateAt(text, k);
    if (c !== null) cands.push(c);
  }
  return cands;
};
interface SplitPoint {
  le: number;
  rs: number;
}
const bestSplit = (text: string, a: number, b: number): SplitPoint => {
  const scored = splitCandidates(text, a, b)
    .filter(([le, rs]) => le - a + 1 >= 10 && b - rs + 1 >= 10)
    .map(([le, rs, dash]): SplitPoint & { sc: number } => ({
      le,
      rs,
      // Review W3b P3-3: a line starting with a dash reads as a fragment; a punctuation mark within 30 characters of the middle is better.
      sc: Math.abs(le - a + 1 - (b - rs + 1)) + (dash ? 30 : 0),
    }))
    .sort((x, y) => x.sc - y.sc)[0];
  if (scored !== undefined) return { le: scored.le, rs: scored.rs };
  let k = a + Math.floor((b - a) / 2);
  while (k > a && text[k] !== ' ') k--;
  return { le: k - 1, rs: k + 1 };
};
function splitSpan(text: string, span: Span, max: number): Span[] {
  const [a, b] = span;
  if (b - a + 1 <= max) return [[a, b]];
  const best = bestSplit(text, a, b);
  return splitSpan(text, [a, best.le], max).concat(splitSpan(text, [best.rs, b], max));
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
const cueScenes = scenes.filter(
  (sc) => Boolean(sc.audio) && existsSync(`${root}/assets/vo/scene-${sc.n}.alignment.json`),
); // voiceover not prepared yet — the scene stays without cues
const alignmentText = (al: Alignment): string =>
  al.characters
    .join('')
    .replace(/(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|от|по|на|до|за|из)[ \t]+/giu, (m) =>
      m.replace(/[ \t]+$/, '\u00a0'),
    );
const sceneCues = (sc: FilmScene): Cue[] => {
  const al: Alignment = JSON.parse(
    readFileSync(`${root}/assets/vo/scene-${sc.n}.alignment.json`, 'utf8'),
  );
  const text = alignmentText(al),
    st = al.character_start_times_seconds,
    en = al.character_end_times_seconds;
  const mine: Cue[] = [];
  for (const [a, b] of sentenceSpans(text)) {
    const parts = splitSpan(text, [a, b], MAX_CUE);
    parts.forEach(([pa, pb], i) => {
      const next = i < parts.length - 1 ? parts[i + 1] : undefined;
      mine.push({
        sc,
        a: sc.speechStart + finite(st[pa], `cue start ${pa}`),
        z:
          sc.speechStart +
          (next === undefined
            ? finite(en[pb], `cue end ${pb}`) + HOLD
            : finite(st[next[0]], `next cue start ${next[0]}`)),
        spokenEnd: sc.speechStart + finite(en[pb], `cue end ${pb}`),
        text: wrap(backSub(text.slice(pa, pb + 1))),
      });
    });
  }
  return mine.map((c, i) => {
    const next = mine[i + 1];
    return next === undefined ? c : { ...c, z: Math.min(c.z, next.a - 0.02) };
  });
};
const cues: Cue[] = [];
for (const sc of cueScenes) cues.push(...sceneCues(sc));

// R2: exactly two allowed END cuts of lines from previous blocks 1/3 (85.787->85.5, 149.321->149).
// Producer-backed boundary: visual start of the tail title; no manual VTT/SRT edits and no global HOLD.
type TailCue = NonNullable<Tail['previousCue']>;
const checkTailBound = (title: TailTitleCard, next: FilmScene, plan: Tail): number => {
  const id = title.id;
  finite(next.speechStart, `${id}.speechStart`);
  finite(next.titleStart, `${id}.chapterStart`);
  finite(title.duration, `${id}.duration`);
  const bound = finite(next.speechStart - title.duration, `${id}.visualStart`);
  if (Math.abs(bound - plan.visualStart) > 1e-9)
    fail(`${id}: visual start ${bound} != ${plan.visualStart}`);
  if (Math.abs(next.titleStart - plan.visualStart) < 1e-9)
    fail(`${id}: глава не должна начинаться с visual start`);
  return bound;
};
const countWords = (text: string): number =>
  text
    .trim()
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const checkCueIdentity = (id: string, cue: Cue, pc: TailCue): number => {
  finite(cue.a, `${id}.cue.a`);
  finite(cue.z, `${id}.cue.z`);
  finite(cue.spokenEnd, `${id}.cue.spokenEnd`);
  if (Math.round(cue.a * 1000) !== Math.round(pc.originalStart * 1000))
    fail(`${id}: начало реплики изменилось`);
  if (Math.round(cue.z * 1000) !== Math.round(pc.originalEnd * 1000))
    fail(`${id}: исходный конец реплики ${cue.z} != ${pc.originalEnd}`);
  if (cue.text !== pc.text) fail(`${id}: текст реплики изменился: ${JSON.stringify(cue.text)}`);
  if (cue.spokenEnd > pc.trimmedEnd + 1e-9) fail(`${id}: срез задевает произнесённые слова`);
  const words = countWords(cue.text);
  if (words !== pc.wordCount) fail(`${id}: число слов ${words} != ${pc.wordCount}`);
  return words;
};
const trimTail = (title: TailTitleCard): void => {
  const plan = trimPlan.get(title.id) ?? fail(`нет tail-плана для ${title.id}`);
  const next =
    scenes.find((s) => hasSceneNumber(s, title)) ?? fail(`нет сцены ${title.of} для ${title.id}`);
  const prev = scenes[scenes.indexOf(next) - 1] ?? fail(`нет предыдущей сцены для ${title.id}`);
  const bound = checkTailBound(title, next, plan);
  const cue =
    cues.filter((c) => c.sc === prev).at(-1) ?? fail(`${title.id}: нет реплики предыдущей сцены`);
  const pc = plan.previousCue ?? fail(`${title.id}: tails.previousCue отсутствует`);
  const words = checkCueIdentity(title.id, cue, pc);
  const needed = finite(words / 3 + 1, `${title.id}.neededSeconds`);
  finite(pc.trimmedEnd - cue.a, `${title.id}.availableSeconds`);
  if (pc.trimmedEnd - cue.a < needed - 1e-9)
    fail(`${title.id}: недостаточно времени чтения ${pc.trimmedEnd - cue.a} < ${needed}`);
  if (Math.abs(pc.trimmedEnd - bound) > 1e-9)
    fail(`${title.id}: срез ${pc.trimmedEnd} != visual start ${bound}`);
  cue.z = pc.trimmedEnd;
};
const trimmed = tailTitles.reduce((count, title) => {
  trimTail(title);
  return count + 1;
}, 0);
if (trimmed !== 2) fail(`ожидались ровно два END-среза, получено ${trimmed}`);
if (cues.length !== PLAN.cueCount) fail(`реплик ${cues.length}, ожидалось ${PLAN.cueCount}`);
for (const [i, title] of tailTitles.entries()) {
  const sc = scenes.find((s) => hasSceneNumber(s, title));
  const expected = finite(PLAN.chaptersVoiceStarts[i], `chaptersVoiceStarts[${i}]`);
  if (!sc || Math.abs(sc.titleStart - expected) > 1e-9)
    fail(`главы должны остаться voice-based: ${title.id} != ${expected}`);
}

for (const [i, cue] of cues.entries()) {
  finite(cue.a, `cues[${i}].start`);
  finite(cue.z, `cues[${i}].end`);
}
mkdirSync(dirname(R), { recursive: true });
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
    start: +(s.titleStart + HEAD).toFixed(2),
    titleStart: +(s.titleStart + HEAD).toFixed(2),
    speechStart: +(s.speechStart + HEAD).toFixed(2),
    end: +(s.end + HEAD).toFixed(2),
  }));
const firstPart = parts[0] ?? fail('нет сцен с номером части');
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
