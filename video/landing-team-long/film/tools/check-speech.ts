#!/usr/bin/env node
// Checking finished video speech against the voiceover text (whisper large-v3-turbo, ru): word-level LCS, mismatches listed
// node tools/check-speech.ts <video.mp4> [output-dir]
// Reference — work/vo-input.md (what went to voiceover). Writes <dir>/whisper.txt and diff.txt; prints the summary and v3 gate words
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(process.argv[2]!);
const out = resolve(process.argv[3] ?? `${root}/renders/check`);
mkdirSync(out, { recursive: true });
// Recognition per scene (boundaries — scenes.json): whisper on the whole video skips long chunks, per scene it doesn't
const scenes: { n: number; duration: number }[] = JSON.parse(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
let t0 = 0;
const asrScenes = [];
for (const sc of scenes) {
  const nn = String(sc.n).padStart(2, '0'),
    wav = `${out}/scene-${nn}.wav`;
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-ss',
    t0.toFixed(3),
    '-t',
    sc.duration.toFixed(3),
    '-i',
    file,
    '-vn',
    '-ar',
    '16000',
    '-ac',
    '1',
    wav,
  ]);
  asrScenes.push(
    spawnSync(
      'whisper-cli',
      [
        '-m',
        `${homedir()}/.cache/whisper/ggml-large-v3-turbo.bin`,
        '-l',
        'ru',
        '-f',
        wav,
        '-nt',
        '-np',
        '-bs',
        '5',
        '-mc',
        '0',
      ],
      { encoding: 'utf8', maxBuffer: 1 << 28 },
    ).stdout,
  );
  t0 += sc.duration;
}
const asr = asrScenes.map((x, i) => `[${i + 1}] ${x.trim()}`).join('\n');
writeFileSync(`${out}/whisper.txt`, asr);
// Latin letters and digits in the recognized text are normalized to the reference Russian spelling (voiceover is recorded in Russian, whisper writes as on the pages)
const BACK: [RegExp, string][] = [
  [/\bai pdlc\b/g, 'эй ай пи ди эл си'],
  [/\bpdlc\b/g, 'пи ди эл си'],
  [/\badr\b/g, 'эй ди ар'],
  [/\bdesign md\b/g, 'дизайн точка эм ди'],
  [/\bsdd\b/g, 'эс ди ди'],
  [/\bqa\b/g, 'кью эй'],
  [/\bci\b/g, 'си ай'],
  [/\bai\b/g, 'эй ай'],
  [/\bgit\b/g, 'гит'],
  [/\bopenspec\b/g, 'опенспек'],
  [/\bmarkdown\b/g, 'маркдаун'],
  [/\bconfluence\b/g, 'конфлюенс'],
  [/\bkilo\b/g, 'кило'],
  [/\bdora\b/g, 'дора'],
  [/кьюэй/g, 'кью эй'],
  [/мета ?репозитори/g, 'мета репозитори'],
];
const NUM: Record<string, string> = {
  1: 'один',
  2: 'два',
  3: 'три',
  4: 'четыре',
  5: 'пять',
  6: 'шесть',
  7: 'семь',
  8: 'восемь',
  9: 'девять',
};
const base = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[-‑–—]/g, ' ')
    .replace(/[^a-zа-я0-9 \n.,!?;:]/g, ' ');
const fix = (s: string, isGot: boolean) => {
  let x = base(s);
  if (isGot) x = x.replace(/\b[1-9]\b/g, (d) => NUM[d]!);
  for (const [re, to] of BACK) x = x.replace(re, to);
  return x.match(/[a-zа-я0-9]+/g) ?? [];
};
const body = readFileSync(`${root}/work/vo-input.md`, 'utf8');
const ref = fix(body.slice(body.search(/\*\*1\./)).replace(/\*\*\d+\.[^*]*\*\*/g, ' '), false);
const got = fix(asr.replace(/^\[\d+\]/gm, ' '), true);
const n = ref.length,
  m = got.length;
const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
for (let i = n - 1; i >= 0; i--)
  for (let j = m - 1; j >= 0; j--)
    dp[i]![j] =
      ref[i] === got[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
let i = 0,
  j = 0;
const lines: string[] = [];
let miss: string[] = [],
  extra: string[] = [],
  at = 0;
const flush = () => {
  if (miss.length || extra.length)
    lines.push(`ref#${at}: ожидали «${miss.join(' ')}» → услышали «${extra.join(' ')}»`);
  miss = [];
  extra = [];
};
while (i < n || j < m) {
  if (i < n && j < m && ref[i] === got[j]) {
    flush();
    i++;
    j++;
    at = i;
  } else if (j >= m || (i < n && dp[i + 1]![j]! >= dp[i]![j + 1]!)) {
    if (!miss.length && !extra.length) at = i;
    miss.push(ref[i++]!);
  } else {
    if (!miss.length && !extra.length) at = i;
    extra.push(got[j++]!);
  }
}
flush();
writeFileSync(`${out}/diff.txt`, lines.join('\n') + '\n');
console.log(
  `whisper: слов в тексте ${n}, распознано ${m}, совпало ${dp[0]![0]!} (${((100 * dp[0]![0]!) / n).toFixed(1)} %), расхождений ${lines.length}`,
);
const gate = asr.match(/[Оо]тм[еёЕ]т\S*|[Оо]тм[еЕ]ч\S*|[Мм]ен[еёЕ]джер\S*(?:\s+\S+)?/g) ?? [];
console.log(`слова гейта в распознанном: ${gate.length ? gate.join('; ') : 'нет'}`);
