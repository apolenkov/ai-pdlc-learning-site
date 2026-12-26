import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  type Config,
  type Measured,
  type Options,
  parseConfig,
  parseMeasured,
  type Runner,
  type RunResult,
  sha256Text,
} from '../../../../video/_shared/tools/voice/voice-only.ts';

export const FF_PROBE = '/x/ffprobe';
const BASE_SAMPLES = 100000; // the fake base audio at 48 kHz
const SAMPLE_RATE_48 = 48000; // the builder works at 48 kHz
const PACKET_SAMPLES = 1152; // one MP3 frame at 44.1 kHz
const FIRST_PACKET_SKIP = 1105; // the encoder delay inside the first packet
const PROBE_RATE_44 = 44100; // sample rates the ffprobe stub answers with
const PROBE_RATE_22 = 22050;
const ACCEPTED_I_LUFS = -16.2; // finished-file loudness inside the acceptance window
const DEFAULT_TRUE_PEAK_DB = -2.4; // fake true peak when the caller names no other
const DB_TO_LINEAR_BASE = 10; // dB → linear: 10^(dB/20)
const DB_AMPLITUDE_SCALE = 20;
const LUFS_DECIMALS = 3; // decimals of lavfi.r128.I in the stub output
const LINEAR_DECIMALS = 6; // decimals of lavfi.r128.true_peak in the stub output

const SANDBOX_FILES: Record<string, string> = {
  'in.mp4': 'video',
  'a.mp3': 'aaa',
  'b.mp3': 'bbb',
  ffmpeg: 'bin',
};

export interface Sandbox {
  readonly dir: string;
  readonly config: () => Config;
  readonly opts: Options;
}

const sandboxConfig = (dir: string, h: (n: string) => string): Config =>
  parseConfig(
    {
      schema: 'voice-only-config/v1',
      id: 'fake',
      pin: { path: 'in.mp4', sha256: h('in.mp4'), size: 5 },
      video: { timeBase: '1/15360', packets: 1, durationS: BASE_SAMPLES / SAMPLE_RATE_48 },
      base: { samples48: BASE_SAMPLES },
      expectedDelta16: 80,
      replicas: [
        { id: 'a', path: 'a.mp3', sha256: h('a.mp3'), dataStart: 0, dataDuration: 1, volume: 1 },
        {
          id: 'b',
          path: 'b.mp3',
          sha256: h('b.mp3'),
          dataStart: 1.5,
          dataDuration: 0.5,
          volume: 1,
        },
      ],
      results: { root: 'results' },
    },
    'pin',
    dir,
  );

export function sandbox(): Sandbox {
  const root = join(import.meta.dirname, '../../../../.cache/voice-only-tests');
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(join(root, 'run-'));
  for (const [n, d] of Object.entries(SANDBOX_FILES)) writeFileSync(join(dir, n), d);
  const h = (n: string): string => sha256Text(SANDBOX_FILES[n] ?? '');
  return {
    dir,
    config: () => sandboxConfig(dir, h),
    opts: {
      ffmpeg: { path: join(dir, 'ffmpeg'), sha256: h('ffmpeg') },
      ffprobe: FF_PROBE,
      outDir: join(dir, 'out'),
      outFile: 'fake.mp4',
    },
  };
}

export const isRec = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const NO_RUN: Runner = () => {
  throw new Error('runner must not be called');
};
export const loudnorm = (type: string, outI = '-16.31', outTp = '-2.50'): string =>
  `[Parsed_loudnorm_5 @ 0x600000a4c000] \n{\n\t"input_i" : "-19.09",\n\t"input_tp" : "-1.52",\n\t"input_lra" : "3.30",\n\t"input_thresh" : "-29.23",\n\t"output_i" : "${outI}",\n\t"output_tp" : "${outTp}",\n\t"output_lra" : "3.20",\n\t"output_thresh" : "-26.45",\n\t"normalization_type" : "${type}",\n\t"target_offset" : "0.31"\n}\n`;
export const result = (stderr: string, stdout = ''): RunResult => ({
  status: 0,
  signal: null,
  stdout,
  stderr,
  error: null,
});

/**
 * ffprobe JSON for MP3 44.1 kHz with n44 playback samples (1152-sample packets, skip 1105,
 * remainder in padding).
 */
export function probeJson(n44: number): string {
  const packets = Math.ceil((n44 + FIRST_PACKET_SKIP) / PACKET_SAMPLES);
  const pad = packets * PACKET_SAMPLES - FIRST_PACKET_SKIP - n44;
  return JSON.stringify({
    streams: [{ codec_name: 'mp3', sample_rate: '44100', time_base: '1/14112000' }],
    packets: Array.from({ length: packets }, (_, k) => ({
      duration: 368640,
      side_data_list: [
        {
          side_data_type: 'Skip Samples',
          skip_samples: k === 0 ? FIRST_PACKET_SKIP : 0,
          discard_padding: k === packets - 1 ? pad : 0,
        },
      ],
    })),
  });
}

/**
 * stdout of measuring the finished file (ebur128 + ametadata): the last value is final; tpDb —
 * dBTP, linear value derived from it; iLufs — whole-file I loudness (by default in the acceptance
 * window).
 */
export const truePeakOut = (tpDb: number, iLufs = ACCEPTED_I_LUFS): string =>
  `frame:0 pts:0 pts_time:0.1\nlavfi.r128.I=-30.5\nlavfi.r128.true_peak=0.01\nframe:1 pts:1 pts_time:0.2\nlavfi.r128.I=${iLufs.toFixed(LUFS_DECIMALS)}\nlavfi.r128.true_peak=${(DB_TO_LINEAR_BASE ** (tpDb / DB_AMPLITUDE_SCALE)).toFixed(LINEAR_DECIMALS)}\n`;

interface FakeSinks {
  readonly tp?: Record<string, number>;
  readonly measured?: string[];
  /** write into the sandbox during pass 2, e.g. to change an input mid-run */
  readonly mutate?: { readonly file: string; readonly text: string };
}

const DEFAULT_PEAKS: Record<string, number> = {
  aac: DEFAULT_TRUE_PEAK_DB,
  aac_at: DEFAULT_TRUE_PEAK_DB,
};

/** ffprobe stub answer: MP3 at 44.1 kHz for a.mp3, 22.05 kHz otherwise. */
const probeResult = (argv: string[]): RunResult =>
  result('', probeJson(argv.includes('a.mp3') ? PROBE_RATE_44 : PROBE_RATE_22));

/** ffmpeg stub: first pass, second pass and measuring exactly the created file. */
export const fake =
  (calls: string[][], type = 'dynamic', sinks: FakeSinks = {}) =>
  (program: string, argv: string[]): RunResult => {
    const tp = sinks.tp ?? DEFAULT_PEAKS;
    const measured = sinks.measured ?? [];
    if (program === FF_PROBE) return probeResult(argv);
    if (argv.some((t) => t.startsWith('ebur128='))) {
      const enc = measuredEncoder(argv);
      return result('', truePeakOut(tp[enc] ?? DEFAULT_TRUE_PEAK_DB));
    }
    calls.push(argv);
    if (argv.includes('-f')) return result(loudnorm(type));
    if (sinks.mutate) writeFileSync(sinks.mutate.file, sinks.mutate.text);
    measured.push(argv[argv.indexOf('-c:a') + 1] ?? '');
    writeFileSync(argv[argv.length - 1] ?? '', `mp4-bytes-${measured[measured.length - 1] ?? ''}`);
    return result(loudnorm(type));
  };

/**
 * The encoder of the finished file comes from the file passed as `-i` in argv: the fake ebur128
 * measurement measures exactly that one.
 */
const measuredEncoder = (argv: string[]): string => {
  const file = argv[argv.indexOf('-i') + 1] ?? '';
  return readFileSync(file, 'utf8').replace(/^mp4-bytes-/, '');
};

const isStrings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');
const isNumbers = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'number');

export function loadFixture(): {
  config: Record<string, unknown>;
  samples: number[];
  measured: Measured;
  pass1Argv: string[];
  pass2Argv: string[];
} {
  const raw: unknown = JSON.parse(
    readFileSync(
      join(
        import.meta.dirname,
        '../../../../video/_shared/tools/voice/voice-only.fixtures/r3-reference.json',
      ),
      'utf8',
    ),
  );
  assert.ok(isRec(raw));
  const { config, measured, pass1Argv, pass2Argv, mp3Samples48: samples } = raw;
  assert.ok(isRec(config) && isRec(measured) && isNumbers(samples));
  assert.ok(isStrings(pass1Argv) && isStrings(pass2Argv));
  const strs: Record<string, string> = {};
  for (const [k, v] of Object.entries(measured)) strs[k] = String(v);
  return { config, samples, measured: parseMeasured(strs, 'fixture'), pass1Argv, pass2Argv };
}
