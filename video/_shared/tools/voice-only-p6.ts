// P6 acceptance of the voice-only builder (see voice-only.ts): window, measurement of the finished file (argv and output parsing), verdict.
// Pure functions without spawning processes.
import { must } from './voice-only-plan.ts';

export const P6_WINDOW = { integratedMin: -16.5, integratedMax: -15.5, truePeakMax: -1.5 };

/**
 * P6 acceptance. `output_i` and `output_tp` from loudnorm are taken before the limiter and
 * encoder, so the finished file cannot be accepted from them alone: loudness I
 * (`encodedIntegratedLufs`) and true peak (`encodedTruePeakDb`) come from a repeat ebur128
 * measurement of the finished file after the encoder. Acceptance uses the finished file and
 * additionally loudnorm's output_i/output_tp; measurements are mandatory, no verdict without them.
 */
export function p6(
  o: Record<string, string>,
  encodedTruePeakDb: number,
  encodedIntegratedLufs: number,
): { pass: boolean; reasons: string[] } {
  const { integratedMin: lo, integratedMax: hi, truePeakMax: tpMax } = P6_WINDOW;
  const reasons: string[] = [];
  const outside = (v: number): boolean => !(v >= lo && v <= hi);
  if (!Number.isFinite(encodedTruePeakDb) || encodedTruePeakDb > tpMax)
    reasons.push(`true peak готового файла ${encodedTruePeakDb} > ${tpMax}`);
  if (outside(encodedIntegratedLufs))
    reasons.push(`громкость I готового файла ${encodedIntegratedLufs} вне [${lo}, ${hi}]`);
  const i = Number(o['output_i']);
  const tp = Number(o['output_tp']);
  if (outside(i)) reasons.push(`output_i ${i} вне [${lo}, ${hi}]`);
  if (!Number.isFinite(tp) || tp > tpMax) reasons.push(`output_tp ${tp} > ${tpMax}`);
  return { pass: reasons.length === 0, reasons };
}

/**
 * true peak and loudness I of the finished file (ebur128 peak=true, metadata on stdout): the same
 * measurement as the independent qc.
 */
export function buildTruePeakArgv(file: string): string[] {
  return [
    '-n',
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'error',
    '-threads',
    '1',
    '-protocol_whitelist',
    'file',
    '-i',
    file,
    '-map',
    '0:a:0',
    '-af',
    'ebur128=peak=true:metadata=1:framelog=quiet,ametadata=mode=print:file=-',
    '-f',
    'null',
    '-',
  ];
}
/**
 * The last lavfi.r128.I value is the whole finished file's loudness in LUFS (the same the
 * independent qc reads).
 */
export function parseIntegratedLufs(stdout: string, what: string): number {
  let last: number | null = null;
  for (const m of stdout.matchAll(/^lavfi\.r128\.I=(-?[0-9.]+)$/gm)) last = Number(m[1]);
  must(last !== null && Number.isFinite(last), `${what}: нет lavfi.r128.I в выводе ebur128`);
  return last ?? Number.NaN;
}
/** The last lavfi.r128.true_peak value (linear) → dBTP; full silence — −200. */
export function parseTruePeakDb(stdout: string, what: string): number {
  let last: number | null = null;
  for (const m of stdout.matchAll(/^lavfi\.r128\.true_peak=(-?[0-9.]+(?:e-?[0-9]+)?|-?inf)$/gm))
    last = (m[1] ?? '').endsWith('inf') ? 0 : Number(m[1]);
  must(last !== null && !Number.isNaN(last), `${what}: нет lavfi.r128.true_peak в выводе ebur128`);
  return last !== null && last > 0 ? Math.round(20000 * Math.log10(last)) / 1000 : -200;
}
