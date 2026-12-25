#!/usr/bin/env node
// VTT subtitles from voiceover alignment: one cue per sentence (or the part after ";" / ":"), scene time + its offset.
// A short head before ":" is not split from the continuation; a long cue is cut at a dash.
// Cue end: 0.3 s tail, but no later than scene end and no later than the next cue's start minus a 0.02 s gap,
// otherwise the player shows two cues at once.
// node tools/make-vtt.ts [out.vtt] writes the track
// node tools/make-vtt.ts --selftest verifies cue-end clamping, writes no files
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scenes: { n: number | string; duration: number }[] = JSON.parse(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const terms: [string, string][] = JSON.parse(readFileSync(`${root}/terms.json`, 'utf8'));
const ts = (x: number) => {
  const h = Math.floor(x / 3600),
    m = Math.floor((x % 3600) / 60),
    s = x % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
};
const GAP = 0.02,
  TAIL = 0.3,
  MAX_CUE = 110,
  SHORT_HEAD = 9;
// voiceover is recorded in Russian, in subtitles as on the pages (terms.json)
const backSub = (s: string) =>
  terms.reduce(
    (acc, [from, to]) =>
      acc.replace(new RegExp(`(?<![\\p{L}\\p{N}])${from}(?![\\p{L}\\p{N}])`, 'giu'), to),
    s,
  );

/**
 * Cue end: no later than the next one's start in the same scene minus the gap, and no later than
 * the scene end.
 */
export const clampEnds = (cues: Cue[], sceneEnd: number): Cue[] => {
  for (const [i, c] of cues.entries()) {
    const next = cues[i + 1];
    if (next !== undefined) c.end = Math.min(c.end, next.start - GAP);
    c.end = Math.min(c.end, sceneEnd);
    assert.ok(Number.isFinite(c.start) && c.end > c.start, `Реплика без длины: ${c.text}`);
    assertNoOverlap(cues, i, c);
  }
  return cues;
};

const assertNoOverlap = (cues: Cue[], i: number, c: Cue): void => {
  const prev = i === 0 ? undefined : cues[i - 1];
  if (prev === undefined) return;
  assert.ok(c.start >= prev.end, `Перекрытие реплик: ${prev.text} / ${c.text}`);
};

/** A short head before ":" (≤ 9 chars) stays with the continuation. */
const mergeShortHead = (parts: Part[]) =>
  parts.flatMap((part, i) => {
    const next = parts[i + 1];
    if (
      part.body.endsWith(':') &&
      part.body.length <= SHORT_HEAD + 1 &&
      next &&
      !/^[А-ЯЁA-Z]/u.test(next.body)
    ) {
      next.i0 = part.i0;
      next.body = `${part.body} ${next.body}`;
      return [];
    }
    return [part];
  });

/** Cut a long cue at a dash nearer the middle: it reads on screen in 3–7 s. */
const splitLong = (part: Part) => {
  if (part.body.length <= MAX_CUE) return [part];
  const poses = [...part.body.matchAll(/ — /gu)]
    .map((x) => x.index)
    .filter((i) => i > 10 && part.body.length - i > 10);
  const mid = part.body.length / 2;
  poses.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  const cut = poses[0];
  if (cut === undefined) return [part];
  return [
    { i0: part.i0, i1: part.i0 + cut + 1, body: part.body.slice(0, cut + 2).trimEnd() },
    { i0: part.i0 + cut + 3, i1: part.i1, body: part.body.slice(cut + 3) },
  ];
};

if (process.argv[2] === '--selftest') {
  const first = { start: 0, end: 2.3, text: 'первая' };
  const second = { start: 2, end: 3, text: 'вторая' };
  const cues = [first, second];
  assert.ok(first.end > second.start, 'отрицательный пример: без зажима перекрытие есть');
  clampEnds(cues, 9);
  assert.ok(Math.abs(first.end - 1.98) < 1e-9, `ожидал 1.98, получил ${first.end}`);
  assert.ok(first.end <= second.start - GAP);
  assert.deepEqual(
    mergeShortHead([
      { i0: 0, i1: 5, body: 'Шаги:' },
      { i0: 7, i1: 20, body: 'дальше текст.' },
    ]).length,
    1,
    'короткую голову склеиваем',
  );
  assert.deepEqual(
    mergeShortHead([
      { i0: 0, i1: 11, body: 'Шесть задач:' },
      { i0: 13, i1: 20, body: 'дальше текст.' },
    ]).length,
    2,
    'длинную голову не склеиваем',
  );
  console.log('make-vtt: ok');
} else {
  const partsOf = (text: string): Part[] =>
    [...text.matchAll(/[^.!?;:]+[.!?;:]?/g)]
      .map((match) => {
        const raw = match[0];
        const lead = raw.length - raw.trimStart().length;
        const body = raw.trim();
        return { index: match.index, lead, body };
      })
      .filter((p) => p.body !== '')
      .map((p) => ({
        i0: p.index + p.lead,
        i1: p.index + p.lead + p.body.length - 1,
        body: p.body,
      }));
  const sceneAt = (s: { n: number | string; duration: number }, t0: number): Cue[] => {
    const alignment: Alignment = JSON.parse(
      readFileSync(
        `${root}/assets/vo/scene-${String(s.n).padStart(2, '0')}.alignment.json`,
        'utf8',
      ),
    );
    const timeAt = (times: number[], i: number, what: string): number => {
      const value = times[i];
      if (value === undefined) throw new Error(`scene-${String(s.n)}: индекс ${i} вне ${what}`);
      return value;
    };
    return mergeShortHead(partsOf(alignment.characters.join('')))
      .flatMap(splitLong)
      .map((part) => ({
        start: t0 + timeAt(alignment.character_start_times_seconds, part.i0, 'start times'),
        end: t0 + timeAt(alignment.character_end_times_seconds, part.i1, 'end times') + TAIL,
        text: backSub(part.body),
      }));
  };
  const cues: Cue[] = [];
  scenes.forEach((s, i) => {
    const t0 = scenes.slice(0, i).reduce((sum, p) => sum + p.duration, 0);
    cues.push(...clampEnds(sceneAt(s, t0), t0 + s.duration));
  });
  const out = `WEBVTT\n\n${cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n\n`).join('')}`;
  const file = resolve(process.argv[2] ?? `${root}/renders/film.vtt`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out);
  console.log(`${file}: ${cues.length} реплик`);
}

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}
interface Cue {
  start: number;
  end: number;
  text: string;
}

interface Part {
  body: string;
  i0: number;
  i1: number;
}
