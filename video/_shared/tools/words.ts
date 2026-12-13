#!/usr/bin/env node
// Тайминги слов сцены для привязки анимации: node tools/words.ts <N…>
import { readFileSync } from 'node:fs';
for (const n of process.argv.slice(2)) {
  const a: Alignment = JSON.parse(
    readFileSync(
      new URL(`../assets/vo/scene-${String(n).padStart(2, '0')}.alignment.json`, import.meta.url),
      'utf8',
    ),
  );
  const out = [];
  let w = '',
    s = 0;
  a.characters.forEach((c, i) => {
    if (c === ' ') {
      if (w) out.push(`${s.toFixed(1)} ${w}`);
      w = '';
    } else {
      if (!w) s = a.character_start_times_seconds[i]!;
      w += c;
    }
  });
  if (w) out.push(`${s.toFixed(1)} ${w}`);
  console.log(`# ${n}: ${out.join(' | ')}\n`);
}

type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
