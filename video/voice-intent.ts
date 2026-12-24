#!/usr/bin/env node
// Voiceover package for the "Intent and Plan" course (steps 1–4, block-i1…i4): one command for all films.
// What it does: flag and scene checks across all selected films, then a proxy preflight
// of ElevenLabs (synthesis only), then for each film in turn — generate work/vo-input.md from
// storyboard.md, tools/voice.ts (voiceover in blocks), tools/vo-normalize.ts, tools/build-vo.ts,
// tools/sync-dur.ts, tools/build-captions.ts, tools/build-titles.ts, tools/build-index.ts.
// Stop at the first error.
// How to run: node video/voice-intent.ts [--only=i2,i3] [--synthesize] [--overwrite-scenes] [--force] [--dry]
// Paid synthesis of missing blocks only with --synthesize; overwriting a diverging scene
// only with --overwrite-scenes (or --force, which re-voices everything). Otherwise the run refuses before
// writing work/vo-input.md and the log.
// Requirements: VPN off (the owner's proxy blocks port 9165), the elevenlabs-key command
// (the key and proxy come from it and never reach the logs; its arguments and output are not printed).
// To estimate cost: node video/voice-intent.ts --dry — prints the character count per film
// and the total offline; multiply the total by the eleven_v4 model rate in the ElevenLabs dashboard.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { blockOrder, parseBlocks } from './block-i1/film/tools/voice.ts';
import { assertSourcesRestored } from './sources-restored.ts';
import { checkSynthesis } from './synthesis-guard.ts';

const here = dirname(fileURLToPath(import.meta.url));
const FILMS = ['i1', 'i2', 'i3', 'i4'];
const MODELS_URL = 'https://api.elevenlabs.io/v1/models';
const STEPS = [
  'vo-input',
  'voice',
  'vo-normalize',
  'build-vo',
  'sync-dur',
  'build-captions',
  'build-titles',
  'build-index',
];

/**
 * Speech blocks from the storyboard: [{ id, title, text }]; the speech is the paragraphs after the
 * header up to "On screen:".
 */
export const extractSpeech = (md: string) => {
  const lines = md.split('\n'),
    out: Draft[] = [];
  let cur: Draft | null = null;
  const flush = () => {
    if (cur) {
      cur.text = cur.parts!.join(' ');
      delete cur.parts;
      out.push(cur);
      cur = null;
    }
  };
  for (const line of lines) {
    const h = /^\*\*(\d+[бм]?)\. ([^*]+)\*\*.*$/.exec(line);
    if (h) {
      flush();
      cur = { id: h[1]!.replace('б', 'b').replace('м', 'm'), title: h[2]!, parts: [] };
      continue;
    }
    if (/^## /.test(line)) {
      flush();
      continue;
    }
    if (!cur) continue;
    if (/^На экране:/.test(line)) {
      cur.closed = true;
      continue;
    }
    if (cur.closed) continue;
    if (line.trim()) cur.parts!.push(line.trim());
  }
  flush();
  for (const b of out) delete b.closed;
  return out;
};

export const voInputText = (step: string, blocks: Draft[]) =>
  `# Вход озвучки шага ${step} (сгенерировано из storyboard.md, не править руками)\n\n` +
  blocks.map((b) => `**${b.id}. ${b.title}** ${b.text}`).join('\n\n') +
  '\n';

const filmDir = (film: string) => resolve(here, `block-${film}/film`);
const logFile = (film: string) => resolve(filmDir(film), 'work/voice-run.log');
const log = (film: string, msg: string) => {
  mkdirSync(resolve(filmDir(film), 'work'), { recursive: true });
  appendFileSync(logFile(film), `${new Date().toISOString()} ${msg}\n`);
};

const sh = (cmd: string, args: string[], opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.status !== 0)
    throw new Error(
      `${cmd} ${args.join(' ')}: exit ${r.status ?? 'signal'}${r.stderr ? ` — ${r.stderr.trim().slice(0, 200)}` : ''}`,
    );
  return r;
};

/**
 * Preflight: the proxy answers a models GET within 15 s. Otherwise a message and exit 2 before any
 * spending.
 */
export const preflight = () => {
  try {
    const proxy = spawnSync('elevenlabs-key', ['proxy'], {
      encoding: 'utf8',
      timeout: 15000,
    }).stdout?.trim();
    const key = spawnSync('elevenlabs-key', ['get'], {
      encoding: 'utf8',
      timeout: 15000,
    }).stdout?.trim();
    if (!proxy || !key) throw new Error('пустой ответ elevenlabs-key');
    const cfg = `proxy = "${proxy}"\nheader = "xi-api-key: ${key}"\n`;
    const r = spawnSync(
      'curl',
      ['-sS', '-K', '-', '-m', '15', '-o', '/dev/null', '-w', '%{http_code}', MODELS_URL],
      { input: cfg, encoding: 'utf8', timeout: 20000 },
    );
    if (r.status !== 0 || r.stdout.trim() !== '200')
      throw new Error(`curl: ${r.stdout.trim() || 'нет ответа'}`);
  } catch {
    console.error('прокси недоступен: отключите VPN на время озвучки');
    process.exit(2);
  }
};

const pairOk = (mp3: string, alignment: string) => {
  try {
    return (
      existsSync(mp3) &&
      existsSync(alignment) &&
      readFileSync(mp3).length > 0 &&
      readFileSync(alignment).length > 0
    );
  } catch {
    return false;
  }
};

const pair = (mp3: string, alignment: string) => ({ mp3, alignment });
const v3Pair = (film: string, id: string) =>
  pair(
    resolve(filmDir(film), `assets/vo/block-${id}.mp3`),
    resolve(filmDir(film), `assets/vo/block-${id}.alignment.json`),
  );
const rawPair = (film: string, id: string) =>
  pair(
    resolve(filmDir(film), `assets/vo/raw/block-${id}.mp3`),
    resolve(filmDir(film), `assets/vo/raw/block-${id}.alignment.json`),
  );
const scenePair = (film: string, id: string) =>
  pair(
    resolve(filmDir(film), `assets/vo/scene-${id}.mp3`),
    resolve(filmDir(film), `assets/vo/scene-${id}.alignment.json`),
  );

// All selected films for the flag check: blocks from storyboard.md, plus a raw take and a scene for each.
const synthesisFilms = (films: string[]) =>
  films.map((film) => {
    const blocks = extractSpeech(
      readFileSync(resolve(here, `block-${film}/storyboard.md`), 'utf8'),
    );
    return {
      name: film,
      blocks: blocks.map((b) => ({
        id: b.id,
        v3: v3Pair(film, b.id),
        raw: rawPair(film, b.id),
        scene: scenePair(film, b.id),
      })),
    };
  });

const runFilm = (film: string, force: boolean) => {
  const dir = filmDir(film),
    step = film.slice(1);
  const blocks = extractSpeech(readFileSync(resolve(here, `block-${film}/storyboard.md`), 'utf8'));
  const voInput = resolve(dir, 'work/vo-input.md');
  mkdirSync(resolve(dir, 'work'), { recursive: true });
  writeFileSync(voInput, voInputText(step, blocks));
  const raw = resolve(dir, 'assets/vo/raw'),
    v3 = resolve(dir, 'assets/vo');
  mkdirSync(raw, { recursive: true });
  const missing = blocks.filter(
    (b) =>
      force ||
      !pairOk(resolve(raw, `block-${b.id}.mp3`), resolve(raw, `block-${b.id}.alignment.json`)),
  );
  const stepRun = (name: string, cmd: string, args: string[], env?: NodeJS.ProcessEnv) => {
    try {
      sh(cmd, args, { cwd: dir, stdio: 'inherit', env: { ...process.env, ...env } });
      log(film, `${name}: ok`);
    } catch (e) {
      log(film, `${name}: ОШИБКА ${(e! as { message?: string }).message}`);
      throw new Error(`${film}: шаг ${name} не выполнен: ${(e! as { message?: string }).message}`, {
        cause: e,
      });
    }
  };
  if (missing.length) {
    stepRun('voice', 'node', [`${dir}/tools/voice.ts`, raw, missing.map((b) => b.id).join(',')], {
      STORYBOARD: voInput,
    });
  } else log(film, 'voice: пропуск (блоки готовы)');
  for (const b of blocks) {
    const out: [string, string] = [
      resolve(v3, `block-${b.id}.mp3`),
      resolve(v3, `block-${b.id}.alignment.json`),
    ];
    if (!force && missing.every((m) => m.id !== b.id) && pairOk(...out)) {
      log(film, `vo-normalize ${b.id}: пропуск`);
      continue;
    }
    stepRun(`vo-normalize ${b.id}`, 'node', [
      `${dir}/tools/vo-normalize.ts`,
      resolve(raw, `block-${b.id}.mp3`),
      resolve(raw, `block-${b.id}.alignment.json`),
      ...out,
    ]);
  }
  for (const name of ['build-vo', 'sync-dur', 'build-captions', 'build-titles', 'build-index'])
    stepRun(name, 'node', [`${dir}/tools/${name}.ts`]);
  const scenes = JSON.parse(readFileSync(resolve(dir, 'scenes.json'), 'utf8')).filter(
    (s) => s.kind !== 'title',
  );
  const speech = scenes.reduce((a, s) => a + (s.audioDuration ?? 0), 0);
  const chars = blocks.reduce((a, b) => a + b.text!.length, 0);
  return { film, blocks: blocks.length, chars, speech };
};

const usage = () =>
  console.log(
    'Использование: node video/voice-intent.ts [--only=i2,i3] [--synthesize] [--overwrite-scenes] [--force] [--dry]',
  );

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    usage();
    process.exit(0);
  }
  const onlyArg = args.find((a) => a.startsWith('--only'));
  const only = onlyArg ? (onlyArg.split('=')[1]?.split(',') ?? []) : [...FILMS];
  const bad = only.filter((f) => !FILMS.includes(f));
  if (bad.length || !only.length) {
    console.error(`неизвестный ролик: ${bad.join(',') || '—'} (есть ${FILMS.join(',')})`);
    process.exit(1);
  }
  const force = args.includes('--force'),
    dry = args.includes('--dry');
  const synthesize = args.includes('--synthesize'),
    overwriteScenes = args.includes('--overwrite-scenes');
  if (dry) {
    console.log('voice-intent --dry: план озвучки (без сети)');
    let tb = 0,
      tc = 0;
    for (const film of only) {
      const blocks = extractSpeech(
        readFileSync(resolve(here, `block-${film}/storyboard.md`), 'utf8'),
      );
      const chars = blocks.reduce((a, b) => a + b.text!.length, 0);
      // Cross-check with parseBlocks in voice.ts: vo-input is single-line, the blocks are the same.
      const ids = blockOrder(Object.keys(parseBlocks(voInputText(film.slice(1), blocks))));
      console.log(`${film}: блоков ${blocks.length} (${ids.join(',')}), знаков ${chars}`);
      tb += blocks.length;
      tc += chars;
    }
    console.log(`шаги: ${STEPS.join(' → ')}`);
    console.log(`итого: блоков ${tb}, знаков ${tc}`);
  } else {
    if (!force) {
      try {
        for (const film of only) assertSourcesRestored(`block-${film}`);
      } catch (e) {
        console.error((e! as { message?: string }).message);
        process.exit(1);
      }
    }
    let needsSynthesis;
    try {
      needsSynthesis = checkSynthesis({
        films: synthesisFilms(only),
        synthesize,
        overwriteScenes,
        force,
      });
    } catch (e) {
      console.error((e! as { message?: string }).message);
      process.exit(1);
    }
    if ((synthesize || force) && needsSynthesis) preflight();
    const results = [];
    for (const film of only) {
      log(film, `старт${force ? ' (--force)' : ''}`);
      try {
        results.push(runFilm(film, force));
      } catch (e) {
        console.error((e! as { message?: string }).message);
        process.exit(1);
      }
    }
    console.log('ролик | блоков | знаков | речь, с');
    for (const r of results) {
      const line = `${r.film} | ${r.blocks} | ${r.chars} | ${r.speech ? r.speech.toFixed(1) : '—'}`;
      console.log(line);
      log(r.film, `итог: ${line}`);
    }
    console.log(`итого знаков: ${results.reduce((a, r) => a + r.chars, 0)}`);
  }
}

type Speech = { id: string; title: string; text: string };
type Draft = Omit<Speech, 'text'> & { parts?: string[]; closed?: boolean; text?: string };
declare const JSON: {
  parse(text: string): { kind?: string; audioDuration?: number }[];
  stringify: JSON['stringify'];
};
