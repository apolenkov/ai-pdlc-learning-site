#!/usr/bin/env node
// Video pins from finished files: ../video-manifest.json and ../MEDIA.sha256 (paths as on disk, `shasum -c` passes from video/landing-route)
// node tools/pin-media.ts after tools/assemble.ts, make-vtt and make-chapters; poster copied to ../landing-route-poster.webp
// Landing player (TASK-923) takes mp4 url, poster, subtitles and chapters from the manifest; each file has sha256 and size
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const film = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(film, '..');
const MEDIA_RELEASE = 'https://github.com/apolenkov/ai-pdlc-learning/releases/download/media-v1'; // like scripts/video/release/media-release.ts
const sha = (rel: string) =>
  createHash('sha256')
    .update(readFileSync(resolve(dir, rel)))
    .digest('hex');
const pin = (rel: string) => ({
  file: rel.split('/').pop(),
  sha256: sha(rel),
  size: statSync(resolve(dir, rel)).size,
});
const POSTER_SRC = 'film/renders/final/landing-route-poster.webp';
const cues = (rel: string) => (readFileSync(resolve(dir, rel), 'utf8').match(/-->/g) ?? []).length;

// all inputs read and hashed before the first write: on error no mix of two builds is left behind
const scenes: { n: number; duration: number }[] = JSON.parse(
  readFileSync(resolve(film, 'scenes.json'), 'utf8'),
);
const duration = Number(
  scenes.reduce((a: number, s: { duration: number }) => a + s.duration, 0).toFixed(3),
);
const WEB = 'film/renders/final/landing-route-720p.mp4',
  MASTER = 'film/renders/final/landing-route-1080p.mp4';
const web = pin(WEB),
  master = pin(MASTER);
const old: { note: string } = JSON.parse(readFileSync(resolve(dir, 'video-manifest.json'), 'utf8'));

const manifest = {
  file: 'landing-route.mp4',
  sha256: web.sha256,
  size: web.size,
  url: `${MEDIA_RELEASE}/${web.sha256.slice(0, 12)}-landing-route.mp4`,
  version: web.sha256.slice(0, 12),
  audio: 'voice-only',
  master: {
    file: 'landing-route-1080p.mp4',
    sha256: master.sha256,
    size: master.size,
    version: master.sha256.slice(0, 12),
    note: 'мастер 1080p в релиз не выкладывается; веб-версию собирает из него tools/assemble.ts',
  },
  poster: { ...pin(POSTER_SRC), file: 'landing-route-poster.webp' },
  tracks: {
    captions: { ...pin('landing-route.vtt'), kind: 'captions', srclang: 'ru' },
    chapters: { ...pin('landing-route.chapters.vtt'), kind: 'chapters', srclang: 'ru' },
    chaptersJson: pin('landing-route.chapters.json'),
  },
  duration,
  captions: cues('landing-route.vtt'),
  chapters: cues('landing-route.chapters.vtt'),
  note: old.note,
};
const lines = [];
for (const s of scenes) {
  const nn = String(s.n).padStart(2, '0');
  for (const ext of ['mp3', 'alignment.json']) lines.push(`film/assets/vo/scene-${nn}.${ext}`);
}
lines.push(WEB, MASTER);
const sums = lines.map((rel: string) => `${sha(rel)}  ./${rel}`);
sums.push(`${manifest.poster.sha256}  ./landing-route-poster.webp`);
for (const rel of [
  'landing-route.vtt',
  'landing-route.chapters.vtt',
  'landing-route.chapters.json',
])
  sums.push(`${sha(rel)}  ./${rel}`);

copyFileSync(resolve(dir, POSTER_SRC), resolve(dir, 'landing-route-poster.webp'));
writeFileSync(resolve(dir, 'video-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(resolve(dir, 'MEDIA.sha256'), sums.join('\n') + '\n');
console.log(
  `pin-media: ${manifest.version}, ${duration} с, ${manifest.captions} реплик, ${manifest.chapters} глав`,
);
