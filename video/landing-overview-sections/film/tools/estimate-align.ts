#!/usr/bin/env node
// ESTIMATED alignment before voiceover: character times at previous video's pace (2.149 words/s) to build and check scenes without voice
// node tools/estimate-align.ts writes assets/vo/scene-NN.alignment.json/.js with field "estimate": true
// Real voiceover (video/voice-landing.ts --only=landing-overview-sections --synthesize --overwrite-scenes, paid) overwrites these files; afterwards re-check scenes against the real words
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WPS = 2.149,
  LEAD: Record<number, number> = { 1: 2.0 };
const md = readFileSync(`${root}/work/vo-input.md`, 'utf8').split('## Текст диктора')[1]!;
mkdirSync(`${root}/assets/vo`, { recursive: true });
for (const m of md.matchAll(/^\*\*(\d+)\. [^*]+\*\* (.+)$/gm)) {
  const n = Number(m[1]),
    nn = String(n).padStart(2, '0'),
    text = m[2]!.trim();
  const words = text.split(/\s+/).length,
    total = words / WPS;
  // char weight: letter 1, space 0.5; pause after comma 3, after period/colon/dash 5 (conventional units)
  const chars = [...text],
    w = chars.map((c, i) =>
      c === ' '
        ? /[.:?!]/.test(chars[i - 1]!)
          ? 5
          : /[,—]/.test(chars[i - 1]!) || chars[i + 1] === '—'
            ? 3
            : 0.5
        : 1,
    );
  const sum = w.reduce((a, b) => a + b, 0),
    lead = LEAD[n] || 0,
    st: number[] = [],
    en: number[] = [];
  let acc = 0;
  chars.forEach((_c, i) => {
    st.push(+(lead + (acc / sum) * total).toFixed(3));
    acc += w[i]!;
    en.push(+(lead + (acc / sum) * total).toFixed(3));
  });
  const file = `${root}/assets/vo/scene-${nn}.alignment.json`;
  writeFileSync(
    file,
    JSON.stringify({
      estimate: true,
      characters: chars,
      character_start_times_seconds: st,
      character_end_times_seconds: en,
    }),
  );
  execFileSync('node', [`${root}/../../_shared/tools/json2js.ts`, 'align', file, nn], {
    stdio: 'ignore',
  });
  console.log(`scene-${nn}: слов ${words}, речь ${(lead + total).toFixed(2)} с`);
}
