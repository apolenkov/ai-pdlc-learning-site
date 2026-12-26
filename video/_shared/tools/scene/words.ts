#!/usr/bin/env node
// Scene word timings for binding animation: node tools/words.ts <N…>
import { readFileSync } from 'node:fs';

declare const JSON: { parse(text: string): Alignment; stringify: JSON['stringify'] };

const at = (times: number[], i: number): number => {
  const value = times[i];
  if (value === undefined) throw new Error(`alignment: нет start time для символа ${i}`);
  return value;
};
const wordsOf = (a: Alignment): string[] => {
  const out: string[] = [];
  let w = '';
  let s = 0;
  a.characters.forEach((c, i) => {
    if (c === ' ') {
      if (w) out.push(`${s.toFixed(1)} ${w}`);
      w = '';
    } else {
      if (!w) s = at(a.character_start_times_seconds, i);
      w += c;
    }
  });
  if (w) out.push(`${s.toFixed(1)} ${w}`);
  return out;
};
for (const n of process.argv.slice(2)) {
  const a: Alignment = JSON.parse(
    readFileSync(
      new URL(`../assets/vo/scene-${n.padStart(2, '0')}.alignment.json`, import.meta.url),
      'utf8',
    ),
  );
  const out = wordsOf(a);
  console.log(`# ${n}: ${out.join(' | ')}\n`);
}

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}
