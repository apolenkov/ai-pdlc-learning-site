import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

import type { Voice } from '../pilot/pilot-video-manifest.ts';
import {
  COURSE_FILM_VOICES,
  type CourseFilm,
  filmHlsNames,
  filmVideo,
} from './course-film-catalog.ts';

// One picture and two voices as HLS (fMP4), cut from the accepted pair of MP4 files by copying the
// streams. The bytes of the container depend on the ffmpeg version, so the checks compare the streams.
const run = promisify(execFile);
/** 64 MiB: ffprobe of a long film prints every packet line and may not be truncated. */
const MAX_PROBE_BUFFER = 67_108_864;
/** Two starts farther apart than this are a different cut, not a container shift. */
const MAX_START_DRIFT_SECONDS = 0.001;
/** 1 byte is 8 bits: a segment of bytes per seconds becomes a bit rate. */
const BITS_IN_BYTE = 8;
/** avc1 fourcc codes write the H.264 level as a hex byte. */
const HEX_RADIX = 16;
const ffmpeg = async (args: string[], cwd?: string): Promise<string> =>
  (await run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { cwd })).stdout;
const ffprobe = async (args: string[]): Promise<string> =>
  (await run('ffprobe', ['-v', 'error', ...args], { maxBuffer: MAX_PROBE_BUFFER })).stdout.trim();

type Stream = 'v' | 'a';

interface Segment {
  source: string;
  dir: string;
  name: string;
  stream: Stream;
}

interface PictureFormat {
  codec: string;
  resolution: string;
}

const streamDigest = async (file: string, stream: Stream): Promise<string> =>
  (await ffmpeg(['-i', file, '-map', `0:${stream}`, '-c', 'copy', '-f', 'md5', '-'])).trim();

/** Presentation time of the first packet: the AAC priming packet starts below zero. */
const firstPacketTime = async (file: string, stream: Stream): Promise<number> => {
  const select = ['-select_streams', stream, '-read_intervals', '%+#1'];
  const entries = ['-show_entries', 'packet=pts_time', '-of', 'csv=p=0'];
  const first = Number.parseFloat(await ffprobe([...select, ...entries, file]));
  assert.ok(Number.isFinite(first), `${file}: no ${stream} packet`);
  return first;
};

async function segment({ source, dir, name, stream }: Segment): Promise<void> {
  await ffmpeg(
    [
      ...['-i', source, '-map', `0:${stream}`, '-c', 'copy', '-map_metadata', '-1'],
      // Without it the muxer moves negative timestamps to zero: the voice starts one priming packet
      // (21 ms) late and a picture with B-frames starts a few frames late.
      ...['-fflags', '+bitexact', '-avoid_negative_ts', 'disabled'],
      ...['-f', 'hls', '-hls_time', '6', '-hls_playlist_type', 'vod'],
      ...['-hls_segment_type', 'fmp4', '-hls_flags', 'single_file'],
      ...['-hls_segment_filename', `${name}.mp4`, `${name}.m3u8`],
    ],
    dir,
  );
}

/** Peak bit rate of one playlist, from the length and duration of each segment. */
export const peakBitRate = (playlist: string): number => {
  const segments = [...playlist.matchAll(/#EXTINF:([\d.]+),\s*#EXT-X-BYTERANGE:(\d+)@/gu)];
  assert.ok(segments.length > 0, 'HLS playlist has no segments');
  return Math.ceil(
    Math.max(
      ...segments.map(([, seconds, bytes]) => (Number(bytes) * BITS_IN_BYTE) / Number(seconds)),
    ),
  );
};

async function pictureFormat(file: string): Promise<PictureFormat> {
  const entries = ['-show_entries', 'stream=codec_name,profile,level,width,height'];
  // Read by name: ffprobe prints fields in its own order, not in the order they are asked for.
  const output = ['-of', 'default=noprint_wrappers=1', file];
  const lines = await ffprobe(['-select_streams', 'v', ...entries, ...output]);
  const fields = new Map(lines.split('\n').map((line) => [line.split('=')[0], line.split('=')[1]]));
  const [codec, profile, level, width, height] = [
    'codec_name',
    'profile',
    'level',
    'width',
    'height',
  ].map((name) => fields.get(name));
  assert.equal(codec, 'h264', `${file}: picture must be H.264`);
  assert.equal(profile, 'High', `${file}: picture must use the High profile`);
  assert.ok(level && width && height, `${file}: ffprobe did not report the picture level or size`);
  return {
    codec: `avc1.6400${Number(level).toString(HEX_RADIX).padStart(2, '0')}`,
    resolution: `${width}x${height}`,
  };
}

interface MasterPlaylist {
  voice: Voice;
  voicePlaylist: string;
  picturePlaylist: string;
  bandwidth: number;
  format: PictureFormat;
}

const master = ({
  voice,
  voicePlaylist,
  picturePlaylist,
  bandwidth,
  format,
}: MasterPlaylist): string =>
  [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    '#EXT-X-INDEPENDENT-SEGMENTS',
    `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="voice",NAME="${voice}",LANGUAGE="${voice}",DEFAULT=YES,AUTOSELECT=YES,URI="${voicePlaylist}"`,
    `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},CODECS="${format.codec},mp4a.40.2",RESOLUTION=${format.resolution},AUDIO="voice",CLOSED-CAPTIONS=NONE`,
    picturePlaylist,
    '',
  ].join('\n');

/** The pair must really be one shooting: the picture stream is identical in both files. */
async function assertSamePicture(name: string, sources: Record<Voice, string>): Promise<void> {
  assert.equal(
    await streamDigest(sources.ru, 'v'),
    await streamDigest(sources.en, 'v'),
    `${name}: RU and EN pictures differ, the film cannot share one picture`,
  );
}

export async function packageFilm(
  film: CourseFilm,
  sources: Record<Voice, string>,
  media: string,
): Promise<void> {
  await assertSamePicture(film.name, sources);
  const dir = resolve(media, 'course-films', film.name);
  const { picture, voices } = filmHlsNames(film);
  await segment({ source: sources.ru, dir, name: picture, stream: 'v' });
  for (const voice of COURSE_FILM_VOICES)
    await segment({ source: sources[voice], dir, name: voices[voice], stream: 'a' });
  const format = await pictureFormat(sources.ru);
  const peak = async (name: string) =>
    peakBitRate(await readFile(resolve(dir, `${name}.m3u8`), 'utf8'));
  for (const voice of COURSE_FILM_VOICES) {
    const bandwidth = (await peak(picture)) + (await peak(voices[voice]));
    await writeFile(
      resolve(media, filmVideo(film, voice)),
      master({
        voice,
        voicePlaylist: `${voices[voice]}.m3u8`,
        picturePlaylist: `${picture}.m3u8`,
        bandwidth,
        format,
      }),
    );
  }
}

/** Every byte range of the playlist lies inside its media file. */
async function checkRanges(dir: string, name: string): Promise<void> {
  const playlist = await readFile(resolve(dir, `${name}.m3u8`), 'utf8');
  const { size } = await stat(resolve(dir, `${name}.mp4`));
  const ranges = [...playlist.matchAll(/BYTERANGE[:=]"?(\d+)@(\d+)/gu)];
  const end = Math.max(...ranges.map(([, length, start]) => Number(length) + Number(start)));
  assert.equal(end, size, `${name}: playlist ranges do not cover the media file`);
  assert.ok(playlist.includes('#EXT-X-ENDLIST'), `${name}: unfinished playlist`);
}

/** A packaged stream: byte-identical to its source and starting at the same time. */
interface SameStream {
  name: string;
  output: string;
  source: string;
  stream: Stream;
}

async function sameStream({ name, output, source, stream }: SameStream): Promise<void> {
  assert.equal(
    await streamDigest(output, stream),
    await streamDigest(source, stream),
    `${name}: stream differs from ${source}`,
  );
  const drift = (await firstPacketTime(output, stream)) - (await firstPacketTime(source, stream));
  assert.ok(
    Math.abs(drift) < MAX_START_DRIFT_SECONDS,
    `${name}: starts ${drift} s away from ${source}`,
  );
}

export async function checkPackagedFilm(
  film: CourseFilm,
  sources: Record<Voice, string>,
  media: string,
): Promise<void> {
  const dir = resolve(media, 'course-films', film.name);
  const { picture, voices } = filmHlsNames(film);
  const same = async (source: string, name: string, stream: Stream) => {
    await checkRanges(dir, name);
    await sameStream({ name, output: resolve(dir, `${name}.mp4`), source, stream });
  };
  for (const voice of COURSE_FILM_VOICES) {
    await same(sources[voice], picture, 'v');
    await same(sources[voice], voices[voice], 'a');
    const playlist = await readFile(resolve(media, filmVideo(film, voice)), 'utf8');
    for (const name of [picture, voices[voice]])
      assert.ok(
        playlist.includes(`${name}.m3u8`),
        `${film.name}: ${voice} playlist misses ${name}`,
      );
  }
}
