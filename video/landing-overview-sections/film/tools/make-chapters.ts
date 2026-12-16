#!/usr/bin/env node
// Video chapters by landing sections: <video>.chapters.json (block-* format: n, title, step, chapter, start, titleStart, speechStart, end)
// and <video>.chapters.vtt (<track kind="chapters"> track)
// Chapter on a scene boundary starts at scene start (scenes.json, chapter field)
// chapter inside a scene (scenes.json, chapters: [{ title, from }]) — from the start of the VTT line whose text begins with `from`
// First run node tools/make-vtt.ts ../landing-overview-sections.vtt, then:
//   node tools/make-chapters.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
}
interface Scene {
  n: number;
  title: string;
  duration: number;
  chapter?: string;
  chapters?: { title: string; from: string }[];
}
interface Chapter {
  n?: number;
  title: string;
  step: null;
  chapter: string;
  start: number;
  titleStart: number;
  speechStart: number;
  end?: number;
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, '..', 'landing-overview-sections');
const scenes = (JSON.parse as (text: string) => Scene[])(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const r3 = (x: number) => Number(x.toFixed(3));
const ts = (x: number) => {
  const m = Math.floor(x / 60),
    s = x % 60;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
};
const sec = (v: string) => {
  const [h, m, s] = v.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
};
const cues = readFileSync(`${out}.vtt`, 'utf8')
  .split(/\n\n+/)
  .map((b) => b.trim().split('\n'))
  .filter((l) => l.length >= 3 && l[1]!.includes('-->'))
  .map((l) => ({ start: sec(l[1]!.split(' --> ')[0]!), text: l.slice(2).join(' ') }));
let t = 0;
const chapters: Chapter[] = [];
for (const s of scenes) {
  const a = (JSON.parse as (text: string) => Alignment)(
    readFileSync(`${root}/assets/vo/scene-${String(s.n).padStart(2, '0')}.alignment.json`, 'utf8'),
  );
  const speech = a.character_start_times_seconds.find((_, k) => /\S/u.test(a.characters[k]!))!;
  const name = s.chapter ?? s.title;
  chapters.push({
    title: name,
    step: null,
    chapter: name,
    start: r3(t),
    titleStart: r3(t),
    speechStart: r3(t + speech),
  });
  for (const c of s.chapters ?? []) {
    const cue = cues.find(
      (q) => q.start >= t && q.start < t + s.duration && q.text.startsWith(c.from),
    );
    if (!cue) throw new Error(`сцена ${s.n}: нет реплики VTT, начинающейся с «${c.from}»`);
    chapters.push({
      title: c.title,
      step: null,
      chapter: c.title,
      start: r3(cue.start),
      titleStart: r3(cue.start),
      speechStart: r3(cue.start),
    });
  }
  t += s.duration;
}
chapters.forEach((c, i) => {
  c.n = i + 1;
  c.end = r3(chapters[i + 1]?.start ?? t);
});
const ordered = chapters.map(
  ({ n, title, step, chapter, start, titleStart, speechStart, end }) => ({
    n,
    title,
    step,
    chapter,
    start,
    titleStart,
    speechStart,
    end,
  }),
);
writeFileSync(`${out}.chapters.json`, JSON.stringify(ordered, null, 2) + '\n');
writeFileSync(
  `${out}.chapters.vtt`,
  'WEBVTT\n\n' +
    ordered.map((c) => `${c.n}\n${ts(c.start)} --> ${ts(c.end!)}\n${c.title}\n`).join('\n'),
);
console.log(`глав: ${ordered.length}, конец ${ordered.at(-1)!.end} с`);
