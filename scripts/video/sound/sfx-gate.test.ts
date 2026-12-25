import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import type { DuckReceipt } from '../../../video/_shared/tools/sfx/sfx-receipt.ts';

const GATE = resolve(import.meta.dirname, '../../../video/_shared/tools/sfx/sfx-gate.ts');
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

/** Mono PCM16 48 kHz: sine of the specified amplitude (peak in dB — from amp). */
const wav = (amp: number): Buffer => {
  const n = 4800;
  const d = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) d.writeInt16LE(Math.round(amp * 32767 * Math.sin(i / 7)), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + d.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(48000, 24);
  h.writeUInt32LE(96000, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(d.length, 40);
  return Buffer.concat([h, d]);
};

interface Opts {
  sfxAmp?: number;
  /** post-build receipt modification: the replacement receipt to write instead */
  edit?: (r: DuckReceipt) => DuckReceipt;
  /** file corruption after the receipt is taken */
  tamper?: 'voice';
  /** fake earshot metrics (by default within the single standard) */
  lufs?: number;
  tp?: number;
  /** profile without music (no --music --duck) */
  noMusic?: boolean;
  /** overriding the earshot metrics; undefined — no metrics in the report */
  metrics?: Record<string, unknown>;
  /** extra item in the metrics list, not an object */
  junkMetric?: unknown;
}

/**
 * A directory with a "clip", stems, alignment (4 words: "and", "not", "speech", "—") and an honest
 * receipt.
 */
const fixture = (o: Opts = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'sfx-gate-'));
  const p = (n: string) => join(dir, n);
  const write = (n: string, b: Buffer | string) => (writeFileSync(p(n), b), p(n));
  const ref = (path: string) => ({ path, sha256: sha(readFileSync(path)) });
  const files = {
    mp4: write('film.mp4', 'видео-как-байты'),
    voice: write('voice.wav', wav(0.5)),
    sfx: write('sfx.wav', wav(o.sfxAmp ?? 0.02)),
    music: write('music.wav', wav(0.1)),
    'music-ducked': write('music-ducked.wav', wav(0.05)),
  };
  // mix report as written by sfx-mix.ts: the old gate trusted it and the constants
  write(
    'film.mp4.sfx.json',
    JSON.stringify({
      voicePeakDb: -2.4,
      gainDb: 1.2,
      sfxPeakDb: { pop: -22 },
      sfxGainDb: 0,
      events: [],
    }),
  );
  const characters = Array.from('а не речь —');
  const al = {
    characters,
    character_start_times_seconds: characters.map((_, i) => i * 0.1),
    character_end_times_seconds: characters.map((_, i) => i * 0.1 + 0.1),
  };
  const alPath = write('scene-01.alignment.json', JSON.stringify(al));
  const draft: DuckReceipt = {
    mp4: ref(files.mp4),
    stems: {
      voice: ref(files.voice),
      sfx: ref(files.sfx),
      music: ref(files.music),
      'music-ducked': ref(files['music-ducked']),
    },
    alignment: [ref(alPath)],
    alignmentWords: 4,
    perWord: [
      { word: 'а', db: 4.6 },
      { word: 'не', db: 5.1 },
      { word: 'речь', db: 5.4 },
    ],
    skipped: [{ word: '—', t0: 0.9, t1: 1, reason: 'no-letters' }],
    min: 4.6,
    median: 5.1,
    max: 5.4,
    words: 3,
  };
  const receipt = o.edit ? o.edit(draft) : draft;
  if (o.tamper) writeFileSync(files.voice, wav(0.4));
  const duck = write('duck.json', JSON.stringify(receipt));
  // fake earshot: writes predetermined metrics to --out
  const overrides: Record<string, unknown> = o.metrics ?? {};
  const base = {
    lufs_i: o.lufs ?? -16,
    true_peak: o.tp ?? -4.2,
    music_frac: 0.9,
    end_silence_s: 0.1,
  };
  const metrics = Object.entries(base).flatMap(([metric, value]) => {
    const reported = metric in overrides ? overrides[metric] : value;
    return reported === undefined ? [] : [{ metric, value: reported }];
  });
  const list: unknown[] = o.junkMetric === undefined ? metrics : [...metrics, o.junkMetric];
  const earshot = write(
    'earshot.sh',
    `#!/bin/sh\nprintf '%s' '${JSON.stringify({ metrics: list })}' > "$6"\n`,
  );
  chmodSync(earshot, 0o755);
  const run = spawnSync(
    process.execPath,
    [GATE, files.mp4, ...(o.noMusic ? [] : ['--music', '--duck', duck])],
    { env: { ...process.env, EARSHOT_BIN: earshot }, encoding: 'utf8' },
  );
  rmSync(dir, { recursive: true, force: true });
  return { code: run.status, out: run.stdout + run.stderr };
};

await test('настоящая квитанция: гейт PASS и называет покрытие слов', () => {
  const r = fixture();
  assert.equal(r.code, 0, r.out);
  assert.match(
    r.out,
    /PASS {2}квитанция дака связана с MP4 и стемами.*3 замеров \+ 1 пропусков = 4 слов/,
  );
});

await test('подставная квитанция {min:5,max:5,words:0} не принимается', () => {
  const r = fixture({
    edit: (q) => ({
      ...q,
      min: 5,
      max: 5,
      median: 5,
      words: 0,
      perWord: [],
      skipped: [],
    }),
  });
  assert.equal(r.code, 1);
  assert.match(r.out, /FAIL {2}квитанция дака/);
  assert.match(r.out, /FAIL {2}дак музыки/);
});

await test('квитанция, снятая с другого MP4, не принимается', () => {
  const r = fixture({
    edit: (q) => ({ ...q, mp4: { ...q.mp4, sha256: sha('чужой ролик') } }),
  });
  assert.equal(r.code, 1);
  assert.match(r.out, /снята с другого MP4/);
});

await test('стем изменён после квитанции — FAIL', () => {
  const r = fixture({ tamper: 'voice' });
  assert.equal(r.code, 1);
  assert.match(r.out, /стем voice: хеш не совпал/);
});

await test('число слов не сходится с alignment — FAIL', () => {
  const r = fixture({ edit: (q) => ({ ...q, skipped: [] }) });
  assert.equal(r.code, 1);
  assert.match(r.out, /≠ слов alignment 4/);
});

await test('реальное слово среди пропусков — FAIL, а не молчаливое исключение', () => {
  const r = fixture({
    edit: (q) => ({
      ...q,
      perWord: q.perWord.slice(1),
      words: 2,
      skipped: [...q.skipped, { word: 'а', t0: 0, t1: 0.1, reason: 'too-short' }],
      min: 5.1,
      median: 5.25,
    }),
  });
  assert.equal(r.code, 1);
  assert.match(r.out, /слово «а» не измерено/);
});

await test('усиленная шина эффектов видна по стему, а не по константам', () => {
  const r = fixture({ sfxAmp: 0.4 });
  assert.equal(r.code, 1);
  assert.match(r.out, /FAIL {2}SFX ≥ 9 дБ под голосом \(по стемам\): 1\.9 дБ/);
});

await test('единый стандарт: −14 LUFS и TP −1,4 не проходят в профиле с музыкой', () => {
  assert.match(fixture({ lufs: -14 }).out, /FAIL {2}громкость −16 ± 1 LUFS/);
  assert.match(fixture({ tp: -1.4 }).out, /FAIL {2}true peak ≤ −1,5 dBTP/);
  const ok = fixture({ lufs: -16.9, tp: -1.6 });
  assert.equal(ok.code, 0, ok.out);
});

await test('единый стандарт: профиль без музыки — −16 ± 1 LUFS и TP ≤ −1,5', () => {
  assert.equal(fixture({ noMusic: true, lufs: -16.2, tp: -1.6 }).code, 0);
  const old = fixture({ noMusic: true, lufs: -14.1, tp: -1.2 });
  assert.equal(old.code, 1);
  assert.match(old.out, /FAIL {2}громкость −16 ± 1 LUFS/);
  assert.match(old.out, /FAIL {2}true peak ≤ −1,5 dBTP/);
});

await test('метрика earshot без конечного числа — FAIL в обоих профилях', () => {
  const names: [boolean, string, RegExp][] = [
    [false, 'end_silence_s', /FAIL {2}тишина в конце/],
    [false, 'lufs_i', /FAIL {2}громкость/],
    [false, 'true_peak', /FAIL {2}true peak/],
    [true, 'music_frac', /FAIL {2}музыка слышна/],
  ];
  const cases = [false, true].flatMap((noMusic) =>
    names
      .filter(([musicOnly]) => !(musicOnly && noMusic))
      .map(([, name, failed]) => ({ noMusic, name, failed })),
  );
  for (const { noMusic, name, failed } of cases)
    for (const value of ['2.6', '0.9', 'invalid', null, undefined]) {
      const r = fixture({ noMusic, metrics: { [name]: value } });
      const label = `${name}=${String(value)} noMusic=${String(noMusic)}\n${r.out}`;
      assert.equal(r.code, 1, label);
      assert.match(r.out, failed, label);
      assert.match(r.out, /нет конечного числа/, label);
    }
  const junk = fixture({ noMusic: true, junkMetric: null });
  assert.notEqual(junk.code, 0, junk.out);
});
