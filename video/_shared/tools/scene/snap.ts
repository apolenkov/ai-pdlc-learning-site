#!/usr/bin/env node
// Scene frames by local time: node tools/snap.ts <N> <t1,t2,…> → snapshots/sNN/ (time is converted to global)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [n, list] = process.argv.slice(2);
const scenes: { n: string | number; duration: number }[] = JSON.parse(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
let start = 0;
for (const s of scenes) {
  if (String(s.n) === String(Number(n))) break;
  start += s.duration;
}
const times = list!
  .split(',')
  .map((x) => (start + Number(x)).toFixed(2))
  .join(',');
const out = `${root}/snapshots/s${String(n).padStart(2, '0')}`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
execFileSync(
  'npx',
  [
    '--yes',
    'hyperframes@0.8.166',
    'snapshot',
    '--at',
    times,
    '--no-end',
    '-o',
    out,
    '--describe',
    'false',
  ],
  {
    cwd: root,
    stdio: 'ignore',
    env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_SKIP_SKILLS: '1' },
  },
);
console.log(out);
