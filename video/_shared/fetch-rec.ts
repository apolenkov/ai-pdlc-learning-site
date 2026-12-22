#!/usr/bin/env node
// Downloads the film's screen recordings from the address in the manifest per rec-manifest.json in film/assets/rec (sha256 is verified, finished files are skipped).
//   node video/_shared/fetch-rec.ts block-0
// Files in the "missing" list aren't published: they're derived (*.v3.*), built by derive-*.sh and retime-*.ts from the sources.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readIfExists } from '../../scripts/lib/read-if-exists.ts';

const video = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const film = process.argv[2];
if (!film) throw new Error('Использование: node video/_shared/fetch-rec.ts block-0');
const {
  files,
  missing,
}: { files: { path: string; sha256: string; url?: string }[]; missing: { path: string }[] } =
  JSON.parse(readFileSync(`${video}/${film}/rec-manifest.json`, 'utf8'));
for (const f of files) {
  const dest = `${video}/${film}/${f.path}`;
  const ready = readIfExists(dest);
  if (ready && createHash('sha256').update(ready).digest('hex') === f.sha256) continue;
  if (!f.url) {
    console.log(`не опубликовано, запись у автора: ${f.path}`);
    continue;
  }
  mkdirSync(dirname(dest), { recursive: true });
  const response = await fetch(f.url);
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${f.path}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== f.sha256)
    throw new Error(`sha256 не совпал: ${f.path}`);
  writeFileSync(dest, bytes);
  console.log(`скачано ${f.path}`);
}
if (missing.length)
  console.log(
    `не опубликованы (строятся скриптами): ${missing.map((m) => m.path.split('/').pop()).join(', ')}`,
  );

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
