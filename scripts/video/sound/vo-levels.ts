#!/usr/bin/env node
// Voice-over loudness per scene: ebur128 measurement and alignment to the target.
//
// node scripts/video/sound/vo-levels.ts report, writes nothing
// node scripts/video/sound/vo-levels.ts --apply align (volume + libmp3lame -q:a 2)
// node scripts/video/sound/vo-levels.ts --film block-0 one video only
// node scripts/video/sound/vo-levels.ts --json <path> same table as JSON
//
// Acceptance: scene loudness spread within a video ≤ SPREAD_MAX dB, each scene peak ≤ PEAK_MAX dBTP.
// Gain = TARGET_LUFS − I, clamped so that Peak + gain ≤ PEAK_CAP; at |gain| < SKIP_DB the file is not
// re-encoded, so a second run changes nothing (idempotency).
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { COURSE_FILM_BLOCKS } from '../course-film/course-film-blocks.ts';

const VIDEO = 'video';
const TARGET_LUFS = -19; // scene voice-over alignment target
const PEAK_CAP = -1.5; // peak limit with headroom to the acceptance −1 dBTP
const PEAK_MAX = -1; // acceptance: each scene peak not above
const SPREAD_MAX = 1; // acceptance: scene loudness spread within a video
const SKIP_DB = 0.05; // below this gain is not applied (repeat run)
const EPS = 1e-9; // float tolerance at the acceptance bounds
const DUR_DECIMALS = 3; // report decimals for a scene duration
const DUR_SHIFT_WARN_S = 0.02; // duration shift after re-encoding that the report warns about
// Column widths of the report table; the header below prints the same layout.
const COL_FILM = 21;
const COL_SCENES = 4;
const COL_I_RANGE = 15;
const COL_SPREAD = 10;
const COL_PEAK = 8;
const COL_I_RANGE_AFTER = 18;
const COL_SPREAD_AFTER = 13;
const COL_PEAK_AFTER = 9;

interface Measured {
  file: string;
  lufs: number;
  peak: number;
}

interface Summary {
  lufs: number[];
  peak: number[];
  spread: number;
  peakMax: number;
}

interface GainRow {
  scene: string;
  gain: number;
  capped: boolean;
  skipped: boolean;
  dur: number;
  durAfter: number;
}

interface FilmReport {
  film: string;
  scenes: number;
  before: Summary;
  gains: GainRow[];
}

const run = (bin: string, args: string[]) =>
  execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function measure(file: string): Measured {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const out = `${res.stdout}${res.stderr}`; // ffmpeg prints the ebur128 report to stderr
  const lufs = [...out.matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)].at(-1)?.[1];
  const peak = [...out.matchAll(/Peak:\s+(-?[\d.]+)\s+dBFS/g)].at(-1)?.[1];
  if (lufs === undefined || peak === undefined)
    throw new Error(`ebur128: не разобрал отчёт для ${file}`);
  return { file, lufs: Number(lufs), peak: Number(peak) };
}

const duration = (file: string) =>
  Number(
    run('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      file,
    ]).trim(),
  );

function applyGain(file: string, gainDb: number): void {
  const tmp = `${file}.leveled.mp3`;
  run('ffmpeg', [
    '-hide_banner',
    '-y',
    '-i',
    file,
    '-af',
    `volume=${gainDb.toFixed(2)}dB`,
    '-c:a',
    'libmp3lame',
    '-q:a',
    '2',
    tmp,
  ]);
  renameSync(tmp, file);
}

const round = (n: number, d = 2) => Number(n.toFixed(d));
const spread = (xs: number[]) => (xs.length ? round(Math.max(...xs) - Math.min(...xs)) : 0);

const argValue = (flag: string): string | undefined => {
  const i = process.argv.indexOf(flag);
  if (i < 0) return undefined;
  const value = process.argv[i + 1];
  if (!value) throw new Error(`нет значения для ${flag}`);
  return value;
};

const filmArg = argValue('--film');
const films = filmArg ? [filmArg] : COURSE_FILM_BLOCKS;
const apply = process.argv.includes('--apply');
const jsonAt = argValue('--json');

// One scene: the report row plus the raw before numbers the film summary needs.
const measureScene = (path: string, f: string): { row: GainRow; lufs: number; peak: number } => {
  const m = measure(path);
  const want = TARGET_LUFS - m.lufs;
  const cap = PEAK_CAP - m.peak;
  const gain = Math.min(want, cap);
  const capped = cap < want - EPS;
  const dur = duration(path);
  let durAfter = dur;
  const skip = Math.abs(gain) < SKIP_DB;
  if (apply && !skip) {
    applyGain(path, gain);
    durAfter = duration(path);
  }
  const row: GainRow = {
    scene: f.replace(/^scene-|\.mp3$/g, ''),
    gain: round(gain),
    capped,
    skipped: skip,
    dur: round(dur, DUR_DECIMALS),
    durAfter: round(durAfter, DUR_DECIMALS),
  };
  return { row, lufs: m.lufs, peak: m.peak };
};

const measureFilm = (film: string): FilmReport => {
  const dir = resolve(VIDEO, film, 'film', 'assets', 'vo');
  const files = readdirSync(dir)
    .filter((f) => /^scene-.*\.mp3$/.test(f))
    .sort();
  if (!files.length) throw new Error(`${dir}: нет scene-*.mp3`);
  const measured = files.map((f) => measureScene(resolve(dir, f), f));
  const before = measured.map((x) => x.lufs);
  const beforePeak = measured.map((x) => x.peak);
  return {
    film,
    scenes: files.length,
    before: {
      lufs: before.map((x) => round(x)),
      peak: beforePeak.map((x) => round(x)),
      spread: spread(before),
      peakMax: round(Math.max(...beforePeak)),
    },
    gains: measured.map((x) => x.row),
  };
};

const reports = films.map(measureFilm);

// Loudness after the run: without --apply the numbers do not move, so the report reuses before.
const measureAfter = (r: FilmReport): Summary => {
  if (!apply)
    return {
      lufs: r.before.lufs,
      peak: r.before.peak,
      spread: r.before.spread,
      peakMax: r.before.peakMax,
    };
  const dir = resolve(VIDEO, r.film, 'film', 'assets', 'vo');
  const lufs: number[] = [];
  const peak: number[] = [];
  for (const f of readdirSync(dir)
    .filter((f) => /^scene-.*\.mp3$/.test(f))
    .sort()) {
    const m = measure(resolve(dir, f));
    lufs.push(round(m.lufs));
    peak.push(round(m.peak));
  }
  return { lufs, peak, spread: spread(lufs), peakMax: round(Math.max(...peak)) };
};

const after: Record<string, Summary> = {};
for (const r of reports) after[r.film] = measureAfter(r);

const afterOf = (film: string) => {
  const a = after[film];
  if (!a) throw new Error(`нет измерений «после» для ${film}`);
  return a;
};

console.log(
  `режим: ${apply ? 'APPLY' : 'отчёт'} · цель ${TARGET_LUFS} LUFS · пик ≤ ${PEAK_CAP} dBTP (приёмка ≤ ${PEAK_MAX}, разброс ≤ ${SPREAD_MAX})\n`,
);
console.log(
  'фильм                 сцен  I до (min…max)     разброс до  пик до   I после (min…max)   разброс после  пик после  гейны',
);
const reportRow = (r: FilmReport, a: Summary): string => {
  const b = r.before;
  return [
    r.film.padEnd(COL_FILM),
    String(r.scenes).padStart(COL_SCENES),
    `${Math.min(...b.lufs).toFixed(1)}…${Math.max(...b.lufs).toFixed(1)}`.padStart(COL_I_RANGE),
    b.spread.toFixed(1).padStart(COL_SPREAD),
    b.peakMax.toFixed(1).padStart(COL_PEAK),
    `${Math.min(...a.lufs).toFixed(1)}…${Math.max(...a.lufs).toFixed(1)}`.padStart(
      COL_I_RANGE_AFTER,
    ),
    a.spread.toFixed(1).padStart(COL_SPREAD_AFTER),
    a.peakMax.toFixed(1).padStart(COL_PEAK_AFTER),
    `  ${[...new Set(r.gains.map((g) => g.gain))].sort((x, y) => x - y).join(', ')}`,
  ].join(' ');
};

const printFilm = (r: FilmReport): boolean => {
  const a = afterOf(r.film);
  console.log(reportRow(r, a));
  const durShift = r.gains.filter(
    (g) => !g.skipped && Math.abs(g.durAfter - g.dur) > DUR_SHIFT_WARN_S,
  );
  if (durShift.length)
    console.log(
      `  ! длительность изменилась > 0,02 с: ${durShift.map((g) => `${g.scene} ${g.dur}→${g.durAfter}`).join(', ')}`,
    );
  const cappedList = r.gains.filter((g) => g.capped);
  if (cappedList.length)
    console.log(
      `  · гейн ограничен пиком: ${cappedList.map((g) => `${g.scene} ${g.gain}`).join(', ')}`,
    );
  return a.spread <= SPREAD_MAX + EPS && a.peakMax <= PEAK_MAX + EPS;
};
const ok = reports.map(printFilm).every(Boolean);
const all = reports.flatMap((r) => afterOf(r.film).lufs);
console.log(
  `\nвсего сцен: ${all.length}, общий разброс после: ${spread(all).toFixed(2)} дБ, максимум пика: ${Math.max(...reports.map((r) => afterOf(r.film).peakMax)).toFixed(2)} dBTP`,
);
console.log(
  ok ? 'PASS: разброс и пики в допуске по всем роликам' : 'FAIL: есть ролики вне допуска',
);
if (jsonAt) {
  writeFileSync(
    jsonAt,
    JSON.stringify({ target: TARGET_LUFS, peakCap: PEAK_CAP, apply, reports, after }, null, 1),
  );
  console.log(`JSON: ${jsonAt}`);
}
if (apply && !ok) process.exitCode = 1;
