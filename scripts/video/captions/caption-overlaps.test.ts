import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import { storedVideos } from '../player/landing/landing-video.ts';
import { readVideoManifest } from '../release/video-manifest.ts';
import { buildCaptionEdition } from './delivery/caption-delivery.ts';

/**
 * All caption tracks: every .vtt/.srt under video/ subdirectories + player tracks in the guides'
 * assets.
 */
const FILM_ROOT = 'video';
const SITE_VIDEO = 'docs/pages/sdlc-development/guides/assets/video';
/**
 * The gap between adjacent cues is the one the generators set: make-vtt.ts and build-captions.ts.
 */
const GAP = 0.02;
const TIME = /(\d{1,2}):(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[.,](\d{3})/u;

interface Cue {
  start: number;
  end: number;
  line: number;
  screen: boolean;
  upper: boolean;
}

const seconds = (parts: (string | undefined)[]): number =>
  Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]) + Number(parts[3]) / 1000;

/** Cue timings of a track (VTT or SRT); line — the timing line number, for the error message. */
const cuesOf = (track: string): Cue[] => {
  const lines = track.split('\n');
  return lines.flatMap((text, index) => {
    const found = TIME.exec(text);
    if (!found) return [];
    return [
      {
        start: seconds(found.slice(1, 5)),
        end: seconds(found.slice(5, 9)),
        line: index + 1,
        screen: lines[index - 1]?.startsWith('screen-') ?? false,
        upper: /\sline:8%\s*$/u.test(text),
      },
    ];
  });
};

/** Adjacent cues where the next starts before the previous ends. */
const overlapped = (cues: Cue[]): { previous: Cue; next: Cue }[] =>
  cues.flatMap((next, index) => {
    const previous = cues[index - 1];
    return previous && next.start < previous.end ? [{ previous, next }] : [];
  });

/** Adjacent cues where the next starts before the previous (broken time order). */
const outOfOrder = (cues: Cue[]): { previous: Cue; next: Cue }[] =>
  cues.flatMap((next, index) => {
    const previous = cues[index - 1];
    return previous && next.start < previous.start ? [{ previous, next }] : [];
  });

/**
 * Relative paths of all .vtt/.srt tracks: video/ subdirectories and the guides' video-player
 * assets dir.
 */
async function allTracks(): Promise<string[]> {
  const tracks: string[] = [];
  const films = (await readdir(FILM_ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const film of films) {
    const dir = join(FILM_ROOT, film);
    const files = (await readdir(dir)).filter((file) => /\.(?:vtt|srt)$/u.test(file)).sort();
    for (const file of files) tracks.push(`${FILM_ROOT}/${film}/${file}`);
  }
  const siteFiles = (await readdir(SITE_VIDEO))
    .filter((file) => /\.(?:vtt|srt)$/u.test(file))
    .sort();
  for (const file of siteFiles) tracks.push(`${SITE_VIDEO}/${file}`);
  return tracks;
}

await test('реплики всех дорожек не перекрываются и идут по времени', async () => {
  const problems: string[] = [];
  const checked: string[] = [];
  for (const path of await allTracks()) {
    const cues = cuesOf(await readFile(path, 'utf8'));
    if (cues.length === 0) problems.push(`${path}: нет ни одной реплики с таймингами`);
    for (const cue of cues)
      if (cue.end <= cue.start)
        problems.push(`${path}:${cue.line}: реплика нулевой или отрицательной длины`);
    for (const { previous, next } of overlapped(cues))
      problems.push(
        `${path}:${next.line}: старт на ${((previous.end - next.start) * 1000).toFixed(0)} мс раньше конца предыдущей (строка ${previous.line})`,
      );
    for (const { previous, next } of outOfOrder(cues))
      problems.push(
        `${path}:${next.line}: старт раньше предыдущей реплики (${next.start.toFixed(3)} с < ${previous.start.toFixed(3)} с)`,
      );
    checked.push(path);
  }
  assert.ok(checked.length >= 20, `ожидается не менее 20 дорожек, найдено ${checked.length}`);
  assert.deepEqual(
    problems,
    [],
    'реплики перекрываются или идут не по времени — плеер покажет две сразу',
  );
  console.log(`caption-overlaps: проверено дорожек ${checked.length} (зазор ${GAP} с)`);
});

await test('перекрывающаяся пара ловится (негативный фикстур)', () => {
  const track =
    'WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.300\nпервая реплика\n\n2\n00:00:02.000 --> 00:00:03.000\nвторая реплика\n';
  const found = overlapped(cuesOf(track));
  assert.equal(found.length, 1, 'перекрытие 300 мс должно находиться');
  const [pair] = found;
  assert.ok(
    pair && Math.abs(pair.previous.end - pair.next.start - 0.3) < 1e-9,
    'величина перекрытия — 300 мс',
  );
  assert.deepEqual(
    overlapped(cuesOf(track.replace('00:00:02.300', '00:00:01.980'))),
    [],
    'после зажима до «начало следующей − 0,02» перекрытия нет',
  );
});

function rejectedOverlaps(cues: Cue[]): { previous: Cue; next: Cue }[] {
  return cues.flatMap((next, index) =>
    cues
      .slice(0, index)
      .filter((previous) => previous.end > next.start)
      .filter(
        (previous) =>
          previous.screen === next.screen ||
          (previous.screen ? !previous.upper || next.upper : previous.upper || !next.upper),
      )
      .map((previous) => ({ previous, next })),
  );
}

await test('published captions overlap only when a screen cue is above a speech cue', async () => {
  const root = resolve(import.meta.dirname, '../../..');
  let screenCues = 0;
  for (const { manifest } of storedVideos()) {
    const film = await readVideoManifest(root, { manifest });
    for (const mp4 of [film, film.localized?.en?.video].filter((item) => item !== undefined)) {
      const edition = await buildCaptionEdition(root, manifest, mp4);
      for (const { file, bytes } of Object.values(edition)) {
        const cues = cuesOf(bytes.toString());
        screenCues += cues.filter((cue) => cue.screen).length;
        assert.deepEqual(outOfOrder(cues), [], file);
        assert.deepEqual(rejectedOverlaps(cues), [], file);
      }
    }
  }
  assert.ok(screenCues > 0, 'at least one screen cue is published');
});

await test('screen and speech require separate positions and a third cue is rejected', () => {
  const track =
    'WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nSpeech\n\nscreen-heading\n00:00:01.000 --> 00:00:03.000 line:8%\nOn screen: heading\n';
  assert.deepEqual(rejectedOverlaps(cuesOf(track)), []);
  assert.equal(rejectedOverlaps(cuesOf(track.replace(' line:8%', ''))).length, 1);
  for (const id of ['screen-subheading\n', '']) {
    const extra = `\n${id}00:00:02.000 --> 00:00:03.000${id ? ' line:8%' : ''}\nThird cue\n`;
    assert.equal(rejectedOverlaps(cuesOf(track + extra)).length, 1);
  }
});
