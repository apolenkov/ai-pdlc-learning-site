#!/usr/bin/env node
// Downloads the film's screen recordings from the address in the manifest per rec-manifest.json in film/assets/rec (sha256 is verified, finished files are skipped).
//   node video/_shared/fetch-rec.ts block-0
// Files in the "missing" list aren't published: they're derived (*.v3.*), built by derive-*.sh and retime-*.ts from the sources.
import { createHash } from 'node:crypto';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readIfExists } from '../../scripts/lib/read-if-exists.ts';
import { releaseAssetUrl } from '../../scripts/video/release/media-release.ts';

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };

const video = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const film = process.argv[2];
if (!film) throw new Error('Использование: node video/_shared/fetch-rec.ts block-0');
if (!/^[a-z0-9][a-z0-9-]*$/iu.test(film)) throw new Error('Invalid recording folder');
// A tracked symlink must not redirect the manifest, an existing clip or its parent directory.
const recordingPath = (relative: string): string => {
  let current = video;
  for (const part of [film, ...relative.split('/')]) {
    current = resolve(current, part);
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error('Invalid recording symlink');
  }
  return current;
};

const {
  files,
  missing,
}: { files: { path: string; sha256: string; url?: string }[]; missing: { path: string }[] } =
  JSON.parse(readFileSync(recordingPath('rec-manifest.json'), 'utf8'));
for (const f of files) {
  if (!/^film\/assets\/rec\/[a-z0-9][a-z0-9._-]*\.mp4$/iu.test(f.path))
    throw new Error('Invalid recording path');
  const dest = recordingPath(f.path);
  const ready = readIfExists(dest);
  if (ready && createHash('sha256').update(ready).digest('hex') === f.sha256) continue;
  if (!f.url) {
    console.log(`не опубликовано, запись у автора: ${f.path}`);
    continue;
  }
  const response = await fetch(releaseAssetUrl(f.url));
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${f.path}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== f.sha256)
    throw new Error(`sha256 не совпал: ${f.path}`);
  mkdirSync(dirname(dest), { recursive: true });
  const work = mkdtempSync(resolve(dirname(dest), '.recording-'));
  try {
    const part = resolve(work, 'clip.mp4');
    writeFileSync(part, bytes);
    renameSync(part, dest);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`скачано ${f.path}`);
}
if (missing.length)
  console.log(
    `не опубликованы (строятся скриптами): ${missing.map((m) => m.path.split('/').pop()).join(', ')}`,
  );
