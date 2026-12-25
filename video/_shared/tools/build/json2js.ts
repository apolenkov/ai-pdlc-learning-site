#!/usr/bin/env node
// JSON -> JS converter so the composition does not use fetch.
//   node tools/json2js.ts align  assets/vo/scene-1.alignment.json 01   -> assets/vo/scene-01.alignment.js  (window.ALIGN["01"])
//   node tools/json2js.ts clicks assets/rec/clicks-1.json         01   -> assets/rec/clicks-01.js         (window.CLICKS["01"])
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [kind = '', input = '', nn = ''] = process.argv.slice(2);
if (!['align', 'clicks'].includes(kind) || !input || !/^(\d{2}|0[bm])$/.test(nn)) {
  console.error(
    'Использование: node tools/json2js.ts <align|clicks> <вход.json> <NN, две цифры, 0b или 0m>',
  );
  process.exit(1);
}
const data: Record<string, unknown[]> = JSON.parse(readFileSync(input, 'utf8'));
if (kind === 'align') {
  const need = (name: string): unknown[] => {
    const value = data[name];
    if (!Array.isArray(value)) throw new Error(`В alignment нет массива ${name}`);
    return value;
  };
  const chars = need('characters');
  const starts = need('character_start_times_seconds');
  const ends = need('character_end_times_seconds');
  if (chars.length !== starts.length || chars.length !== ends.length) {
    throw new Error('Длины characters / start / end не совпадают');
  }
} else if (
  !Array.isArray(data) ||
  data.some((c: Record<string, unknown>) => !['t', 'x', 'y'].every((k) => typeof c[k] === 'number'))
) {
  throw new Error('clicks.json: ожидается массив [{"t","x","y","label"}], t/x/y — числа');
}
const name = kind === 'align' ? 'ALIGN' : 'CLICKS';
const out = join(dirname(input), kind === 'align' ? `scene-${nn}.alignment.js` : `clicks-${nn}.js`);
writeFileSync(
  out,
  `window.${name} = window.${name} || {};\nwindow.${name}[${JSON.stringify(nn)}] = ${JSON.stringify(data)};\n`,
);
console.log('записан', out);

declare const JSON: {
  parse(text: string): Record<string, unknown[]>;
  stringify: JSON['stringify'];
};
