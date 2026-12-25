#!/usr/bin/env node
// Audio gate before releasing a video: earshot critique + sfx-mix report. If it fails, the video is not released.
// node video/_shared/tools/sfx/sfx-gate.ts <video.mp4> (<video>.mp4.sfx.json sits next to it)
// Single loudness standard for site and course videos (Fable 18.10): −16 ± 1 LUFS, true peak ≤ −1.5 dBTP — in both profiles.
// Video without music (former profile): −16 ± 1 LUFS, true peak ≤ −1.5 dBTP, trailing silence ≤ 1.5 s,
// SFX ≥ 9 dB below the voice peak, hover ≥ 0.15 s from phrase start. The critical "music 0 %" is not counted.
// Video with music (--music flag): −16 ± 1 LUFS, true peak ≤ −1.5 dBTP, music audible
// in ≥ 62 % of windows, SFX ≥ 9 dB below the voice, trailing silence ≤ 1.5 s, and music ducking under the voice of 4–6 dB.
// Ducking is accepted only by receipt (--duck <json>, see sfx-receipt.ts): non-empty, finite numbers,
// measurements + skips = alignment words, sha256 of the MP4 and stems match the files. SFX level comes from
// the stems (the real effects bus with sfx-gain, not PEAK_DB constants). Without a receipt, PASS means nothing.
// --last-words <film dir> checks the source voiceover and the final AAC; --last-word-only <film dir> checks the source voiceover without the MP4.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

import { isObject, readAs } from '../../json-guards.ts';
import { checkLastWords, checkLastWordsMp4 } from './sfx-last-word.ts';
import { type DuckReceipt, verifyReceipt, wavPeakDb } from './sfx-receipt.ts';

const lastOnlyAt = process.argv.indexOf('--last-word-only');
const lastMp4At = process.argv.indexOf('--last-word-mp4');
if (lastOnlyAt >= 0 || lastMp4At >= 0) {
  const at = lastOnlyAt >= 0 ? lastOnlyAt : lastMp4At;
  const film = process.argv[at + 1];
  const finalMp4 = lastMp4At >= 0 ? process.argv[at + 2] : undefined;
  if (!film || (lastMp4At >= 0 && !finalMp4))
    throw new Error(
      'usage: sfx-gate.ts --last-word-only <film dir> | --last-word-mp4 <film dir> <final.mp4>',
    );
  const results = finalMp4 ? checkLastWordsMp4(film, finalMp4) : checkLastWords(film);
  for (const r of results)
    console.log(
      `${r.status}\t${basename(resolve(film, '..'))}\t${r.scene}\t${r.word}\t${r.t0.toFixed(3)}\t${r.t1.toFixed(3)}\t${r.peakDbfs ?? ''}\t${r.reason ?? ''}`,
    );
  const exitCode = (): number => {
    if (!results.length || results.some((r) => r.status === 'UNKNOWN')) return 2;
    if (results.some((r) => r.status === 'FAIL')) return 1;
    return 0;
  };
  process.exit(exitCode());
}

const withMusic = process.argv.includes('--music');
const duckAt = process.argv.indexOf('--duck');
const duckFile = duckAt < 0 ? '' : (process.argv[duckAt + 1] ?? '');
const lastAt = process.argv.indexOf('--last-words');
const lastFilm = lastAt < 0 ? '' : (process.argv[lastAt + 1] ?? '');
const mp4 = resolve(process.argv.slice(2).find((a) => a.endsWith('.mp4')) ?? '');
if (!mp4) throw new Error('usage: sfx-gate.ts <film.mp4> [--music] [--duck duck.json]');
const earshot = process.env.EARSHOT_BIN ?? join(homedir(), 'work/earshot/.venv/bin/earshot');
const jsonOut = join(tmpdir(), `sfx-gate-${process.pid}.json`);
execFileSync(earshot, ['--threads', '4', 'critique', mp4, '--out', jsonOut], {
  stdio: ['ignore', 'ignore', 'ignore'],
});
const isCritique = (value: unknown): value is { metrics: Record<string, unknown>[] } =>
  isObject(value) && Array.isArray(value.metrics) && value.metrics.every(isObject);
const reported = new Map(readAs(jsonOut, isCritique).metrics.map((m) => [m.metric, m.value]));
// A non-finite number or a missing metric is NaN: any comparison with it is false, so the check fails.
const metric = (name: string): number => {
  const value = reported.get(name);
  return typeof value === 'number' && Number.isFinite(value) ? value : NaN;
};
const shown = (name: string, text: (value: number) => string): string => {
  if (Number.isNaN(metric(name))) {
    const value = reported.get(name);
    return `нет конечного числа (${value === undefined ? 'метрики нет' : JSON.stringify(value)})`;
  }
  return text(metric(name));
};
interface Report {
  voicePeakDb: number;
  gainDb: number;
  sfxPeakDb: Record<string, number>;
  events: { kind: string; t: number; phraseStart?: number }[];
}
const isReport = (value: unknown): value is Report =>
  isObject(value) &&
  typeof value.voicePeakDb === 'number' &&
  typeof value.gainDb === 'number' &&
  isObject(value.sfxPeakDb) &&
  Object.values(value.sfxPeakDb).every((peak) => typeof peak === 'number') &&
  Array.isArray(value.events) &&
  value.events.every((e) => isObject(e) && typeof e.kind === 'string' && typeof e.t === 'number');
const report = (): Report => readAs(`${mp4}.sfx.json`, isReport);
const checks: [string, boolean, string][] = [];
const push = (name: string, ok: boolean, v: string) => checks.push([name, ok, v]);

if (withMusic) {
  const readDuck = (): { problems: string[]; receipt: DuckReceipt | undefined } => {
    if (!duckFile) return { problems: ['нет квитанции (--duck)'], receipt: undefined };
    try {
      const v = verifyReceipt(JSON.parse(readFileSync(resolve(duckFile), 'utf8')), mp4);
      return { problems: v.problems, receipt: v.r };
    } catch (e) {
      return {
        problems: [`квитанция не читается: ${e instanceof Error ? e.message : String(e)}`],
        receipt: undefined,
      };
    }
  };
  const { problems, receipt } = readDuck();
  const ok = problems.length === 0 && receipt !== undefined;
  push(
    'громкость −16 ± 1 LUFS',
    Math.abs(metric('lufs_i') + 16) <= 1,
    shown('lufs_i', (v) => `${v} LUFS`),
  );
  push(
    'true peak ≤ −1,5 dBTP',
    metric('true_peak') <= -1.5,
    shown('true_peak', (v) => `${v} dBTP`),
  );
  push(
    'музыка слышна ≥ 62 % окон',
    metric('music_frac') >= 0.62,
    shown('music_frac', (v) => `${Math.round(v * 100)} %`),
  );
  // effects level — from the stems: the effects bus already has the real sfx-gain and the sum of overlaid events,
  // the voice is on the same scale (one master gain for everything), so the PEAK_DB report constants are not needed
  const sfxMargin =
    !!receipt && ok ? wavPeakDb(receipt.stems.voice.path) - wavPeakDb(receipt.stems.sfx.path) : NaN;
  push(
    'SFX ≥ 9 дБ под голосом (по стемам)',
    sfxMargin >= 9,
    ok ? `${sfxMargin.toFixed(1)} дБ` : 'стемы не подтверждены квитанцией',
  );
  push(
    'тишина в конце ≤ 1,5 с',
    metric('end_silence_s') <= 1.5,
    shown('end_silence_s', (v) => `${v} с`),
  );
  if (ok) {
    push(
      'квитанция дака связана с MP4 и стемами, покрывает все слова',
      true,
      `${receipt.words} замеров + ${receipt.skipped.length} пропусков = ${receipt.alignmentWords} слов alignment`,
    );
    push(
      'дак музыки под голосом 4–6 дБ (все слова)',
      receipt.min >= 4 && receipt.max <= 6,
      `${receipt.min.toFixed(2)}…${receipt.max.toFixed(2)} дБ по ${receipt.words} словам`,
    );
  } else {
    push('квитанция дака связана с MP4 и стемами, покрывает все слова', false, problems.join('; '));
    push('дак музыки под голосом 4–6 дБ (все слова)', false, 'нет проверенной квитанции');
  }
} else {
  const rep = report();
  const loudestSfx = Math.max(...Object.values(rep.sfxPeakDb)) + rep.gainDb;
  const hovers = rep.events.filter((e) => e.kind === 'hover');
  const hoverGap = hovers.length
    ? Math.min(
        ...hovers.map((e) => (e.phraseStart === undefined ? Number.NaN : e.t - e.phraseStart)),
      )
    : null;
  push(
    'громкость −16 ± 1 LUFS',
    Math.abs(metric('lufs_i') + 16) <= 1,
    shown('lufs_i', (v) => `${v} LUFS`),
  );
  push(
    'true peak ≤ −1,5 dBTP',
    metric('true_peak') <= -1.5,
    shown('true_peak', (v) => `${v} dBTP`),
  );
  push(
    'тишина в конце ≤ 1,5 с',
    metric('end_silence_s') <= 1.5,
    shown('end_silence_s', (v) => `${v} с`),
  );
  push(
    'SFX ≥ 9 дБ под голосом',
    rep.voicePeakDb + rep.gainDb - loudestSfx >= 9,
    `${(rep.voicePeakDb + rep.gainDb - loudestSfx).toFixed(1)} дБ`,
  );
  push(
    'hover ≥ 0,15 с от начала фразы',
    hoverGap === null || hoverGap >= 0.15,
    hoverGap === null ? 'нет hover-событий' : `${hoverGap.toFixed(2)} с`,
  );
}
if (lastFilm) {
  const source = checkLastWords(lastFilm);
  const sourceFailed = source.filter((r) => r.status !== 'PASS');
  push(
    'последнее слово каждой сцены в исходном аудио (> −60 dBFS)',
    source.length > 0 && !sourceFailed.length,
    `${source.length - sourceFailed.length}/${source.length}${sourceFailed.length ? `; ${sourceFailed.map((r) => `${r.scene}:${String(r.word || r.reason)}=${r.peakDbfs ?? '?'}`).join(', ')}` : ''}`,
  );
  const last = checkLastWordsMp4(lastFilm, mp4);
  const failed = last.filter((r) => r.status !== 'PASS');
  push(
    'последнее слово каждой сцены в конечном AAC (> −40 dBFS)',
    last.length > 0 && !failed.length,
    `${last.length - failed.length}/${last.length}${failed.length ? `; ${failed.map((r) => `${r.scene}:${String(r.word || r.reason)}=${r.peakDbfs ?? '?'}`).join(', ')}` : ''}`,
  );
}
for (const [name, ok, v] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${v}`);
process.exit(checks.every((c) => c[1]) ? 0 : 1);
