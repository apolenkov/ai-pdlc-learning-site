#!/usr/bin/env node
// VTT subtitles from voiceover alignment: one cue per sentence (or the part after ";" / ":"), scene time + its offset.
// node tools/make-vtt.ts [out.vtt] writes the track
// node tools/make-vtt.ts --selftest verifies cue-end clamping, writes no files
// Cue end: 0.3 s tail, but no later than scene end and no later than the next cue's start minus a 0.02 s gap,
// otherwise the player shows two lines at once (a review of the tracks found overlaps: 49 and 72 of them up to 300 ms).
// Terms per terms.json: voiceover recorded in Russian, subtitles as on the pages (Git, OpenSpec, Maintainer).
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scenes: { n: number; duration: number }[] = JSON.parse(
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
  SHORT_HEAD = 9;
const backSub = (s: string) =>
  terms.reduce(
    (acc, [from, to]) =>
      acc.replace(new RegExp(`(?<![\\p{L}\\p{N}])${from}(?![\\p{L}\\p{N}])`, 'giu'), to),
    s,
  );

/**
 * End of a cue — no later than the scene end and no later than the start of the next minus the
 * gap; overlap is an error.
 */
type Cue = { start: number; end: number; text: string };
export const clampEnds = (cues: Cue[], sceneEnd: number) => {
  cues.forEach((c, i) => {
    if (cues[i + 1]) c.end = Math.min(c.end, cues[i + 1]!.start - GAP);
    c.end = Math.min(c.end, sceneEnd);
    assert.ok(Number.isFinite(c.start) && c.end > c.start, `Реплика без длины: ${c.text}`);
    assert.ok(
      !i || c.start >= cues[i - 1]!.end,
      i ? `Перекрытие реплик: ${cues[i - 1]!.text} / ${c.text}` : '',
    );
  });
  return cues;
};

/**
 * A short head before ":" (≤ 9 chars) is kept with a continuation: otherwise it flashes for less
 * than 0.7 s.
 */
export const mergeShortHeads = (cues: Cue[]) =>
  cues.flatMap((cue, i) => {
    const next = cues[i + 1];
    if (
      cue.text.endsWith(':') &&
      cue.text.length <= SHORT_HEAD + 1 &&
      next !== undefined &&
      !/^[А-ЯЁA-Z]/u.test(next.text)
    ) {
      next.start = cue.start;
      next.text = `${cue.text} ${next.text}`;
      return [];
    }
    return [cue];
  });

if (process.argv[2] === '--selftest') {
  const cues = [
    { start: 0, end: 2.3, text: 'первая' },
    { start: 2, end: 3, text: 'вторая' },
  ];
  assert.ok(cues[0]!.end > cues[1]!.start, 'отрицательный пример: без зажима перекрытие есть');
  clampEnds(cues, 9);
  assert.ok(Math.abs(cues[0]!.end - 1.98) < 1e-9, `ожидал 1.98, получил ${cues[0]!.end}`);
  assert.ok(cues[0]!.end <= cues[1]!.start - GAP);
  const mergedCues = mergeShortHeads([
    { start: 0, end: 0.6, text: 'Метод:' },
    { start: 0.62, end: 3, text: 'версии и шаблоны.' },
  ]);
  assert.equal(mergedCues.length, 1, 'короткую голову склеиваем');
  assert.equal(mergedCues[0]!.start, 0, 'склейка сохраняет начало головы');
  assert.equal(mergedCues[0]!.text, 'Метод: версии и шаблоны.');
  assert.equal(
    mergeShortHeads([
      { start: 0, end: 2, text: 'Мониторинг:' },
      { start: 2.02, end: 3, text: 'дальше текст.' },
    ]).length,
    2,
    'длинную голову не склеиваем',
  );
  console.log('make-vtt: ok');
} else {
  let t0 = 0,
    n = 0,
    out = 'WEBVTT\n\n';
  for (const s of scenes) {
    const a: {
      characters: string[];
      character_start_times_seconds: number[];
      character_end_times_seconds: number[];
    } = JSON.parse(
      readFileSync(
        `${root}/assets/vo/scene-${String(s.n).padStart(2, '0')}.alignment.json`,
        'utf8',
      ),
    );
    const text = a.characters.join('');
    const re = /[^.!?;:]+[.!?;:]?/g;
    let m;
    const cues = [];
    while ((m = re.exec(text))) {
      const raw = m[0],
        lead = raw.length - raw.trimStart().length,
        body = raw.trim();
      if (!body) continue;
      const i0 = m.index + lead,
        i1 = m.index + lead + body.length - 1;
      // sentence longer than 90 chars split at comma nearer the middle: line reads in 3–5 s
      let cut = -1;
      if (body.length > 90) {
        const mid = body.length / 2;
        let best = 1e9;
        for (let k = 0; k < body.length; k++)
          if (body[k] === ',' && Math.abs(k - mid) < best && k > 25 && body.length - k > 25) {
            best = Math.abs(k - mid);
            cut = k;
          }
      }
      if (cut < 0) {
        cues.push({
          start: t0 + a.character_start_times_seconds[i0]!,
          end: t0 + a.character_end_times_seconds[i1]! + 0.3,
          text: backSub(body),
        });
        continue;
      }
      let j = i0 + cut + 1;
      while (/\s/u.test(text[j]!)) j++;
      cues.push({
        start: t0 + a.character_start_times_seconds[i0]!,
        end: t0 + a.character_end_times_seconds[i0 + cut]! + 0.3,
        text: backSub(body.slice(0, cut + 1)),
      });
      cues.push({
        start: t0 + a.character_start_times_seconds[j]!,
        end: t0 + a.character_end_times_seconds[i1]! + 0.3,
        text: backSub(body.slice(cut + 1).trim()),
      });
    }
    const merged = mergeShortHeads(cues);
    clampEnds(merged, t0 + s.duration);
    for (const c of merged) out += `${++n}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n\n`;
    t0 += s.duration;
  }
  const file = resolve(process.argv[2] ?? `${root}/renders/film.vtt`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out);
  console.log(`${file}: ${n} реплик`);
}
