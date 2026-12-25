// Self-check of vo-gaps.ts on synthetic audio: a tone plus silence of known length and an alignment to it.
//   node tools/test-vo-gaps.ts
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { findGaps } from './vo-gaps.ts';

const dir = mkdtempSync(join(tmpdir(), 'vo-gaps-'));
/** parts: [seconds, audio?] in sequence → wav */
const wav = (name: string, parts: [number, number][]) => {
  const args = ['-v', 'error', '-y'];
  parts.forEach(([d, tone]) =>
    args.push('-f', 'lavfi', '-i', tone ? `sine=f=440:d=${d}` : `anullsrc=r=44100:cl=mono:d=${d}`),
  );
  const f = join(dir, name);
  execFileSync('ffmpeg', [
    ...args,
    '-filter_complex',
    `${parts.map((_, i) => `[${i}:a]aresample=44100,aformat=channel_layouts=mono[a${i}]`).join(';')};${parts.map((_, i) => `[a${i}]`).join('')}concat=n=${parts.length}:v=0:a=1`,
    f,
  ]);
  return f;
};
/** symbols: [symbol, start, end] */
const align = (symbols: [string, number, number][]) => ({
  characters: symbols.map((s) => s[0]),
  character_start_times_seconds: symbols.map((s) => s[1]),
  character_end_times_seconds: symbols.map((s) => s[2]),
});
/** The single row of a result: fails with a clear message if there is not exactly one. */
const only = <T>(rows: T[]): T => {
  assert.equal(rows.length, 1);
  const row = rows[0];
  if (row === undefined) throw new Error('нет единственного элемента');
  return row;
};

try {
  // "ab cd. ef": 180 ms between words (gap), 300 ms after the period (pause at punctuation).
  const a = findGaps(
    wav('a.wav', [
      [0.4, 1],
      [0.18, 0],
      [0.4, 1],
      [0.3, 0],
      [0.4, 1],
    ]),
    align([
      ['а', 0, 0.2],
      ['б', 0.2, 0.4],
      [' ', 0.4, 0.58],
      ['в', 0.58, 0.7],
      ['г', 0.7, 0.88],
      ['.', 0.88, 0.98],
      [' ', 0.98, 1.28],
      ['д', 1.28, 1.48],
      ['е', 1.48, 1.68],
    ]),
  );
  assert.equal(a.findings.length, 1, JSON.stringify(a));
  assert.equal(only(a.findings).kind, 'off');
  const aMs = only(a.findings).ms;
  assert.ok(Math.abs(aMs - 180) < 25, String(aMs));
  assert.equal(a.punct.length, 1);
  assert.equal(only(a.punct).sentence, true);
  assert.ok(Math.abs(only(a.punct).ms - 300) < 25);

  // 150 ms inside the word "ab", no punctuation nearby: a finding.
  const b = findGaps(
    wav('b.wav', [
      [0.2, 1],
      [0.15, 0],
      [0.3, 1],
    ]),
    align([
      ['а', 0, 0.2],
      ['б', 0.35, 0.65],
    ]),
  );
  assert.equal(b.findings.length, 1, JSON.stringify(b));
  assert.equal(only(b.findings).kind, 'off');

  // A 90 ms inter-word silence is natural, not a finding.
  const w = findGaps(
    wav('w.wav', [
      [0.3, 1],
      [0.09, 0],
      [0.3, 1],
    ]),
    align([
      ['а', 0, 0.3],
      [' ', 0.3, 0.39],
      ['б', 0.39, 0.69],
    ]),
  );
  assert.deepEqual(w, { findings: [], punct: [] });

  // 130 ms at a comma is not a finding but a pause at punctuation; continuous speech with no silence — empty.
  const c = findGaps(
    wav('c.wav', [
      [0.3, 1],
      [0.13, 0],
      [0.3, 1],
    ]),
    align([
      ['а', 0, 0.3],
      [',', 0.3, 0.33],
      [' ', 0.33, 0.43],
      ['б', 0.43, 0.73],
    ]),
  );
  assert.equal(c.findings.length, 0, JSON.stringify(c));
  assert.equal(c.punct.length, 1);
  assert.equal(only(c.punct).sentence, false);
  assert.deepEqual(
    findGaps(
      wav('d.wav', [[1, 1]]),
      align([
        ['а', 0, 0.5],
        ['б', 0.5, 1],
      ]),
    ),
    { findings: [], punct: [] },
  );
  console.log('vo-gaps: ok');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
