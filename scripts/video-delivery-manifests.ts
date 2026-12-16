#!/usr/bin/env node
// Course video delivery preparation: recompute sha256/size/duration and edit the manifests.
//   node --experimental-strip-types scripts/video-delivery-manifests.ts [--dry]
// Uploads nothing: only manifest files and printing the upload plan.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mediaUrl } from './media-release.ts';
import { buildLandingRows, formatLandingPlan, parseLandingMode } from './video-delivery-landing.ts';
import { pickWebRender } from './video-delivery-render-name.ts';

/** Course videos this script handles delivery for; landing-* pins live in CD. */
export const FILMS = [
  'block-0',
  'block-sdd',
  'block-r1',
  'block-r2',
  'block-r3',
  'block-r4',
  'block-r4new',
  'block-r4legacy',
  'block-team',
  'block-delivery',
  'block-dark-factory',
  'block-p4',
] as const;

// film manifest: for 0a it is the player file (that is how FILM_MANIFESTS works)
export const manifestPath = (film: string): string =>
  film === 'block-0a'
    ? 'docs/pages/sdlc-development/guides/assets/video/video-manifest.json'
    : `video/${film}/video-manifest.json`;

/** External build operations of one manifest are stubbed in tests. */
export interface FilmManifestDeps {
  root: string;
  dry: boolean;
  sha: (path: string) => string;
  size: (path: string) => number;
  duration: (path: string) => number;
  write: (path: string, text: string) => void;
}

/** Manifest fields involved in the build; the rest are recomputed. */
interface SourceManifest {
  file: string;
  /** Explicit web render name in film/renders when it is not `<video>-720p.mp4`. */
  webFile?: string;
  url: string;
  master?: { file: string; url: string };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const invalidManifest = (film: string): Error => new Error(`${film}: invalid manifest`);

/**
 * Validates the manifest and pulls the fields; the raw `webFile` is checked by the helper itself.
 */
const parseManifest = (film: string, data: unknown): SourceManifest => {
  if (!isRecord(data)) throw invalidManifest(film);
  const { file, url, master, webFile } = data;
  if (typeof file !== 'string' || typeof url !== 'string') throw invalidManifest(film);
  const masterFields =
    isRecord(master) && typeof master.file === 'string' && typeof master.url === 'string'
      ? { master: { file: master.file, url: master.url } }
      : {};
  return { file, url, ...(typeof webFile === 'string' ? { webFile } : {}), ...masterFields };
};

/** Plan line: computed pins and the changed flag of the manifest file. */
export interface FilmManifestRow {
  film: string;
  manifest: string;
  webFile: string;
  webSha: string;
  webSize: number;
  webVer: string;
  mFile: string;
  mSha: string;
  mSize: number;
  mVer: string;
  duration: number;
  changed: boolean;
}

/**
 * Builds and (unless `dry`) rewrites one video's manifest. The web render name comes from the
 * manifest `webFile` field, otherwise `<video>-720p.mp4`.
 */
export const buildFilmManifest = (film: string, deps: FilmManifestDeps): FilmManifestRow => {
  const dir = `${deps.root}/video/${film}/film/renders`;

  const data: unknown = JSON.parse(readFileSync(`${deps.root}/${manifestPath(film)}`, 'utf8'));
  const man = parseManifest(film, data);
  const webFileField = isRecord(data) ? data.webFile : undefined;
  const webRender = pickWebRender(film, { webFile: webFileField }, (name) =>
    existsSync(`${dir}/${name}`),
  );
  const web = `${dir}/${webRender}`;
  const master = `${dir}/${film}.sound.mp4`;
  if (!existsSync(master)) throw new Error(`${film}: нет ${master}`);
  const webSha = deps.sha(web),
    webSize = deps.size(web);
  const mSha = deps.sha(master),
    mSize = deps.size(master);
  const webVer = webSha.slice(0, 12),
    mVer = mSha.slice(0, 12);
  const webFile = man.file; // keep the accepted package file name
  const mFile = man.master?.file ?? `${film}-1080p.mp4`;

  const next = {
    file: webFile,
    ...(man.webFile ? { webFile: man.webFile } : {}),
    sha256: webSha,
    size: webSize,
    url: mediaUrl(webFile, webSha),
    version: webVer,
    master: { file: mFile, sha256: mSha, size: mSize, url: mediaUrl(mFile, mSha) },
    duration: deps.duration(web),
  };

  const changed = JSON.stringify(data) !== JSON.stringify(next);
  if (!deps.dry && changed)
    deps.write(`${deps.root}/${manifestPath(film)}`, `${JSON.stringify(next, null, 2)}\n`);
  return {
    film,
    manifest: manifestPath(film),
    webFile,
    webSha,
    webSize,
    webVer,
    mFile,
    mSha,
    mSize,
    mVer,
    duration: next.duration,
    changed,
  };
};

const main = (): void => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dry = process.argv.includes('--dry');
  const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
  const size = (path: string) => readFileSync(path).length;
  const duration = (path: string) =>
    Number(
      execFileSync(
        'ffprobe',
        ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
        { encoding: 'utf8' },
      ).trim(),
    );
  const landing = parseLandingMode(process.argv, process.env);
  if (landing.mode === 'missing-path') {
    console.error('landing-*: укажи --landing-manifest <путь к CD> или переменную CUSTOMDEV_DIR');
    process.exitCode = 1;
    return;
  }
  if (landing.mode === 'on') {
    const landingRows = buildLandingRows({
      root,
      cdRoot: landing.cdRoot,
      dry,
      sha,
      size,
      duration,
      write: writeFileSync,
    });
    console.log(formatLandingPlan(landingRows, dry).join('\n'));
    return;
  }

  const rows = FILMS.map((film) =>
    buildFilmManifest(film, { root, dry, sha, size, duration, write: writeFileSync }),
  );

  console.log(`${dry ? 'СУХОЙ ПРОГОН' : 'МАНИФЕСТЫ ОБНОВЛЕНЫ'} · фильмов ${rows.length}\n`);
  console.log(
    'фильм                длит.   версия 720p   размер        версия master  размер master   манифест',
  );
  for (const r of rows) {
    console.log(
      `${r.film.padEnd(20)} ${String(r.duration).padStart(6)}  ${r.webVer}  ${String(r.webSize).padStart(9)}  ${r.mVer}  ${String(r.mSize).padStart(11)}  ${r.changed ? 'обновлён' : 'без изменений'} ${r.manifest}`,
    );
  }
  console.log('\nфайлы для релиза media-v1:');
  for (const r of rows) {
    console.log(
      `  ${r.film.padEnd(20)} ${mediaUrl(r.webFile, r.webSha)}   +   ${mediaUrl(r.mFile, r.mSha)}`,
    );
  }
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
