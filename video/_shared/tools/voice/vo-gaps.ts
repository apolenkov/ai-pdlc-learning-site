#!/usr/bin/env node
// Finding gaps and pauses in the voiceover via alignment (course-video voiceover rules, D28).
//   node tools/vo-gaps.ts assets/vo/scene-3.mp3 assets/vo/scene-3.alignment.json [--json]
// Silence: ffmpeg silencedetect, threshold −50 dB, from 30 ms. Each silence inside speech belongs to one of the kinds
// by alignment: "punct" (next to punctuation) or "off" (outside punctuation).
// Finding: a silence longer than 120 ms not next to punctuation (natural inter-word 30–120 ms
// are acceptable: without them words stick together). Model alignment is imprecise (0.1–0.25 s), so "next to punctuation" means
// closer than 0.3 s; a within-word gap shorter than 120 ms cannot be told apart this way, the speech-recognition cross-check catches it.
// Pauses at punctuation are listed separately: comma and similar 100–150 ms, sentence end 280–320 ms.
// Exit code 1 if there are findings.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

declare const JSON: { parse(text: string): Alignment; stringify: JSON['stringify'] };

export const NOISE_DB = -50;
export const MIN_MS = 30;
export const WORD_MAX_MS = 120;
export const SOFT = new Set([',', ':', ';', '—', '–', '-', ')', '»']);
export const HARD = new Set(['.', '!', '?', '…']);
export const PUNCT = new Set([...SOFT, ...HARD]);

/** ffmpeg silencedetect log (it writes to stderr). */
export const detectSilences = (file: string) => {
  const r = spawnSync(
    'ffmpeg',
    [
      '-v',
      'info',
      '-i',
      file,
      '-af',
      `silencedetect=noise=${NOISE_DB}dB:d=${MIN_MS / 1000}`,
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8' },
  );
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return r.stderr;
};

export const parseSilences = (log: string, total: number) => {
  const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  // Silence running to the end of the file has no silence_end.
  return starts.map((s, i) => ({ start: Math.max(0, s), end: ends[i] ?? total }));
};

export const NEAR = 0.3; // model alignment errs by 0.1–0.25 s: a pause is "at punctuation" if the punctuation is closer, within

/**
 * Kind of silence: next to punctuation (by alignment) or not. Within a word, alignment cannot tell
 * reliably.
 */
export const classify = (align: Alignment, gap: Gap) => {
  const {
    characters: ch,
    character_start_times_seconds: st,
    character_end_times_seconds: en,
  } = align;
  const mid = (gap.start + gap.end) / 2;
  if (mid < st[0]! || mid > en.at(-1)!) return { kind: 'edge' };
  let best = null as Best | null;
  ch.forEach((c, i) => {
    if (!PUNCT.has(c)) return;
    const d = mid < st[i]! ? st[i]! - mid : mid > en[i]! ? mid - en[i]! : 0;
    if (d <= NEAR && (!best || d < best.d)) best = { d, c };
  });
  if (best) return { kind: 'punct', sentence: HARD.has(best.c), after: best.c };
  return { kind: 'off', after: '' };
};

export const findGaps = (file: string, align: Alignment) => {
  const total = Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
      { encoding: 'utf8' },
    ),
  );
  const first = align.character_start_times_seconds[0]!;
  const last = align.character_end_times_seconds.at(-1)!;
  const findings = [];
  const punct = [];
  for (const g of parseSilences(detectSilences(file), total)) {
    if (g.end <= first + 0.02 || g.start >= last - 0.02) continue; // before the first and after the last word
    const ms = Math.round((g.end - g.start) * 1000);
    const k = classify(align, g);
    const row = { at: Number(g.start.toFixed(3)), ms, ...k };
    if (k.kind === 'punct') punct.push(row);
    else if (k.kind === 'off' && ms > WORD_MAX_MS) findings.push(row);
  }
  return { findings, punct };
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, alignFile] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!file || !alignFile)
    throw new Error('Использование: node tools/vo-gaps.ts <звук> <alignment.json> [--json]');
  const r = findGaps(file, JSON.parse(readFileSync(alignFile, 'utf8')));
  if (process.argv.includes('--json')) console.log(JSON.stringify(r));
  else {
    console.log(
      `${file}: находок вне знаков ${r.findings.length}; пауз на знаках ${r.punct.length}`,
    );
    for (const f of r.findings)
      console.log(`  РАЗРЫВ ${fmt(f.at)} ${f.ms} мс (${f.kind}, после «${f.after}»)`);
    for (const p of r.punct)
      console.log(
        `  знак  ${fmt(p.at)} ${p.ms} мс ${p.sentence ? 'конец предложения' : 'внутри предложения'} после «${p.after}»`,
      );
  }
  process.exit(r.findings.length ? 1 : 0);
}

type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};
type Gap = { start: number; end: number };

type Best = { d: number; c: string };
