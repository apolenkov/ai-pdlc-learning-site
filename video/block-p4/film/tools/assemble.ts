#!/usr/bin/env node
// Finishing the final block-p4 video after the full render (part bumpers are overlays on scenes, so the film renders in one pass).
//   npx --yes hyperframes@0.8.164 render --output renders/block-p4.mp4 --video-frame-format png     # LANE, 1080p, CRF 16
// "voice only" audio (TASK-671): the render above goes to renders/block-p4.raw.mp4, then node tools/voice-only.ts renders/block-p4.raw.mp4 renders/block-p4.mp4
// node tools/assemble.ts --plan # only check the duration of renders/block-p4.mp4 against scenes.json
// node tools/assemble.ts # renders/block-p4-720p.mp4 (crf 31; mono master — audio copied, stereo — AAC 64k mono) and renders/block-p4.sha256
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = (JSON.parse as (source: string) => { duration: number; overlay?: boolean }[])(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const out1080 = `${root}/renders/block-p4.mp4`,
  out720 = `${root}/renders/block-p4-720p.mp4`;
if (!existsSync(out1080))
  throw new Error(
    'Нет renders/block-p4.mp4: npx --yes hyperframes@0.8.164 render --output renders/block-p4.mp4 --video-frame-format png (под LANE)',
  );

const probe = (f: string, entry = 'format=duration') =>
  execFileSync('ffprobe', ['-v', 'error', '-show_entries', entry, '-of', 'csv=p=0', f], {
    encoding: 'utf8',
  }).trim();
const HEAD =
  (JSON.parse as (source: string) => { headSeconds?: number })(
    readFileSync(`${root}/tools/vo-tail-plan.json`, 'utf8'),
  ).headSeconds ?? 0; // the author's film head (TASK-685)
const planned = HEAD + manifest.filter((s) => !s.overlay).reduce((a, s) => a + s.duration, 0);
const actual = Number(probe(out1080));
console.log(`длительность ${actual.toFixed(2)} с, по scenes.json ${planned.toFixed(2)} с`);
if (Math.abs(actual - planned) > 0.2)
  throw new Error('Длительность рендера не совпадает со scenes.json');
if (process.argv.includes('--plan')) process.exit(0);

// The stereo render is folded to mono by averaging channels (AAC 64k). The "voice only" mono master (TASK-671/685: loudnorm, AAC 128k)
// is copied without re-encoding: pan from c1 on a mono input would attenuate the voice by 6 dB, and a second AAC pass would raise the true peak.
const channels = Number(probe(out1080, 'stream=channels').split('\n').filter(Boolean).at(-1));
const audio =
  channels === 1
    ? ['-c:a', 'copy']
    : ['-c:a', 'aac', '-b:a', '64k', '-af', 'pan=mono|c0=0.5*c0+0.5*c1'];
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-i',
    out1080,
    '-vf',
    'scale=1280:720',
    '-c:v',
    'libx264',
    '-crf',
    '31',
    '-preset',
    'slow',
    '-pix_fmt',
    'yuv420p',
    ...audio,
    '-movflags',
    '+faststart',
    out720,
  ],
  { stdio: 'inherit' },
);
const sums = [out1080, out720].map(
  (f) => `${createHash('sha256').update(readFileSync(f)).digest('hex')}  ${f.split('/').pop()}`,
);
writeFileSync(`${root}/renders/block-p4.sha256`, `${sums.join('\n')}\n`);
console.log(sums.join('\n'));
