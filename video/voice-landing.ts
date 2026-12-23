#!/usr/bin/env node
// Voiceover package for the three main page films (Allan, eleven_v4, 0.85): one run for all films.
//   node video/voice-landing.ts [--only=landing-overview,landing-enabling] [--synthesize] [--overwrite-scenes] [--force] [--dry]
// Order: parse arguments → --dry/--help/--selftest → assertSourcesRestored → flag check
// across all selected films → proxy preflight (synthesis only) → voice → vo-normalize →
// build-vo → sync-dur → make-vtt → make-chapters → build-index.
// Paid synthesis of missing blocks only with --synthesize; overwriting a diverging scene
// only with --overwrite-scenes (or --force, which re-voices everything). Otherwise the run refuses before the first write.
// The overview voice is reused in "before → after" without re-synthesis: the `reuse` map
// plus a text comparison (text matches — copy; does not match — synthesize again).
// cfg.tempo — speeding up the finished voiceover with ffmpeg atempo (with eleven_v4 the speed parameter does not change speech length). Key and proxy come from `elevenlabs-key` and are not printed.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blockOrder, parseBlocks } from './_shared/tools/voice.ts';
import { normalize } from './_shared/tools/vo-normalize.ts';
import { assertSourcesRestored } from './sources-restored.ts';
import { checkSynthesis } from './synthesis-guard.ts';
import { FILMS, type Film } from './voice-landing-films.ts';

const here = dirname(fileURLToPath(import.meta.url));
const STEPS = [
  'voice',
  'vo-normalize',
  'build-vo',
  'sync-dur',
  'build-captions',
  'build-titles',
  'make-vtt',
  'make-chapters',
  'build-index',
];
const MODELS_URL = 'https://api.elevenlabs.io/v1/models';
const TAIL = 1.5;
const FINAL_TAIL = 2.5;

const filmDir = (name: string) => resolve(here, name, 'film');
const voInput = (name: string) => resolve(filmDir(name), 'work/vo-input.md');
const rawDir = (name: string) => resolve(filmDir(name), 'assets/vo/raw');
const v3Dir = (name: string) => resolve(filmDir(name), 'assets/vo');
const voDir = (name: string) => resolve(filmDir(name), 'assets/vo');
const scenesPath = (name: string) => resolve(filmDir(name), 'scenes.json');

const sharedV3 = (fromName: string, id: string) => ({
  mp3: resolve(v3Dir(fromName), `block-${id}.mp3`),
  align: resolve(v3Dir(fromName), `block-${id}.alignment.json`),
});

const pair = (mp3: string, alignment: string) => ({ mp3, alignment });
const v3Pair = (name: string, id: string) =>
  pair(resolve(v3Dir(name), `block-${id}.mp3`), resolve(v3Dir(name), `block-${id}.alignment.json`));
const scenePair = (name: string, id: string) => {
  const nn = id.padStart(2, '0');
  return pair(
    resolve(voDir(name), `scene-${nn}.mp3`),
    resolve(voDir(name), `scene-${nn}.alignment.json`),
  );
};

const sh = (cmd: string, args: string[], opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: 'inherit', ...opts });
  if (r.status !== 0)
    throw new Error(
      `${cmd} ${args.join(' ')}: exit ${r.status ?? 'signal'}${r.stderr ? ` — ${r.stderr.trim().slice(0, 200)}` : ''}`,
    );
  return r;
};

const shOut = (cmd: string, args: string[], opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.status !== 0)
    throw new Error(
      `${cmd} ${args.join(' ')}: exit ${r.status ?? 'signal'}${r.stderr ? ` — ${r.stderr.trim().slice(0, 200)}` : ''}`,
    );
  return r.stdout;
};

const preflight = () => {
  try {
    const proxy = shOut('elevenlabs-key', ['proxy'], { timeout: 15000 }).trim();
    const key = shOut('elevenlabs-key', ['get'], { timeout: 15000 }).trim();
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

const pairOk = (mp3: string, align: string) => {
  try {
    return (
      existsSync(mp3) &&
      existsSync(align) &&
      readFileSync(mp3).length > 0 &&
      readFileSync(align).length > 0
    );
  } catch {
    return false;
  }
};

const flat = (t: string) =>
  t
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[—–-]/g, ' ')
    .replace(/[.,!?;:«»()"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const alignText = (alignPath: string) => {
  try {
    return flat(
      JSON.parse<{ characters: string[] }>(readFileSync(alignPath, 'utf8')).characters.join(''),
    );
  } catch {
    return '';
  }
};

// Only blocks that have a scene in scenes.json are voiced: the film is assembled scene by scene (pilot), vo-input.md stays complete.
const readBlocks = (name: string) => {
  const blocks = parseBlocks(readFileSync(voInput(name), 'utf8'));
  const built = new Set(
    JSON.parse<Scene[]>(readFileSync(scenesPath(name), 'utf8')).map((s) => String(s.n)),
  );
  return { blocks, ids: blockOrder(Object.keys(blocks)).filter((id) => built.has(id)) };
};

// All selected films for the flag check: only blocks that have a scene.
const synthesisFilms = (selected: Film[]) =>
  selected.map((cfg) => {
    const { ids } = readBlocks(cfg.name);
    return {
      name: cfg.name,
      blocks: ids.map((id) => ({ id, v3: v3Pair(cfg.name, id), scene: scenePair(cfg.name, id) })),
    };
  });

// speech acceleration: mp3 through atempo, character times divided by the factor
const retime = (mp3: string, align: Times, k: number) => {
  const tmp = `${mp3}.tmp.mp3`;
  sh('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    mp3,
    '-filter:a',
    `atempo=${k}`,
    '-codec:a',
    'libmp3lame',
    '-q:a',
    '2',
    tmp,
  ]);
  renameSync(tmp, mp3);
  for (const key of ['character_start_times_seconds', 'character_end_times_seconds'] as const)
    align[key] = align[key].map((x) => Math.round((x / k) * 10000) / 10000);
};

// silence before the block speech (intro): mp3 shifted by s seconds, character times too
const lead = (mp3: string, align: Times, s: number) => {
  const tmp = `${mp3}.tmp.mp3`;
  sh('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    mp3,
    '-af',
    `adelay=${Math.round(s * 1000)}:all=1`,
    '-codec:a',
    'libmp3lame',
    '-q:a',
    '2',
    tmp,
  ]);
  renameSync(tmp, mp3);
  for (const key of ['character_start_times_seconds', 'character_end_times_seconds'] as const)
    align[key] = align[key].map((x) => Math.round((x + s) * 10000) / 10000);
};

const ensureV3 = (name: string, cfg: Film, force: boolean) => {
  const { blocks, ids } = readBlocks(name);
  mkdirSync(v3Dir(name), { recursive: true });
  const missing = ids.filter(
    (id) =>
      force ||
      !pairOk(
        resolve(v3Dir(name), `block-${id}.mp3`),
        resolve(v3Dir(name), `block-${id}.alignment.json`),
      ),
  );
  if (!missing.length) return { blocks, ids, generated: [] };

  // Reuse already normalized blocks from another film only if the text matches.
  const copied: string[] = [];
  const rejected = [];
  for (const id of [...missing]) {
    const map =
      cfg.reuse?.[id] ??
      (cfg.sharedFrom && Number(id) <= 3 ? { film: cfg.sharedFrom, block: id } : null);
    if (!map) continue;
    const src = sharedV3(map.film, map.block);
    if (!pairOk(src.mp3, src.align)) continue;
    if (alignText(src.align) !== flat(blocks[id]!)) {
      rejected.push(`${id}←${map.film}:${map.block}`);
      continue;
    }
    copyFileSync(src.mp3, resolve(v3Dir(name), `block-${id}.mp3`));
    copyFileSync(src.align, resolve(v3Dir(name), `block-${id}.alignment.json`));
    copied.push(id);
  }
  if (rejected.length)
    console.log(
      `  ${name}: чужой голос не подошёл по тексту (${rejected.join(', ')}) — синтезируем заново`,
    );
  const toVoice = missing.filter((id) => !copied.includes(id));

  if (toVoice.length) {
    mkdirSync(rawDir(name), { recursive: true });
    const synth = toVoice.filter(
      (id) =>
        force ||
        !pairOk(
          resolve(rawDir(name), `block-${id}.mp3`),
          resolve(rawDir(name), `block-${id}.alignment.json`),
        ),
    );
    if (synth.length)
      sh('node', [resolve(here, '_shared/tools/voice.ts'), rawDir(name), synth.join(',')], {
        cwd: filmDir(name),
        env: { ...process.env, STORYBOARD: voInput(name) },
      });
    for (const id of toVoice) {
      const outMp3 = resolve(v3Dir(name), `block-${id}.mp3`);
      const outAlign = resolve(v3Dir(name), `block-${id}.alignment.json`);
      const r = normalize(
        resolve(rawDir(name), `block-${id}.mp3`),
        JSON.parse(readFileSync(resolve(rawDir(name), `block-${id}.alignment.json`), 'utf8')),
        outMp3,
      );
      if (cfg.tempo) retime(outMp3, r.align, cfg.tempo);
      if (cfg.lead?.[id]) lead(outMp3, r.align, cfg.lead[id]);
      writeFileSync(outAlign, JSON.stringify(r.align));
      const cut = r.ops.reduce((n, o) => n + (o.end - o.start) - o.len, 0);
      console.log(`  ${name} block-${id}: нормализация ${(-cut).toFixed(2)} с`);
    }
  }
  return { blocks, ids, generated: missing };
};

const ffprobeDuration = (mp3: string) => {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3],
    { encoding: 'utf8' },
  ).trim();
  return Number(out);
};

const buildVo = (name: string, cfg: Partial<Film> = {}) => {
  const { ids } = readBlocks(name);
  const scenes = JSON.parse<Scene[]>(readFileSync(scenesPath(name), 'utf8'));
  const lastId = String(Math.max(...scenes.map((s) => Number(s.n))));
  mkdirSync(voDir(name), { recursive: true });
  for (const id of ids) {
    const nn = id.padStart(2, '0');
    const mp3 = resolve(v3Dir(name), `block-${id}.mp3`);
    const align = resolve(v3Dir(name), `block-${id}.alignment.json`);
    if (!pairOk(mp3, align)) throw new Error(`${name}: нет озвучки для блока ${id}`);
    const alignData: Times = JSON.parse(readFileSync(align, 'utf8'));
    copyFileSync(mp3, resolve(voDir(name), `scene-${nn}.mp3`));
    copyFileSync(align, resolve(voDir(name), `scene-${nn}.alignment.json`));
    execFileSync('node', [
      resolve(here, '_shared/tools/json2js.ts'),
      'align',
      resolve(voDir(name), `scene-${nn}.alignment.json`),
      nn,
    ]);
    const audioDuration = ffprobeDuration(resolve(voDir(name), `scene-${nn}.mp3`));
    const speechEnd = alignData.character_end_times_seconds.at(-1)!;
    const usual = id === lastId ? (cfg.finalTail ?? FINAL_TAIL) : (cfg.tail ?? TAIL);
    const tail = cfg.tails?.[id] ?? usual;
    const duration = Math.ceil((Math.max(audioDuration, speechEnd) + tail) * 10) / 10;
    const scene = scenes.find((s) => String(s.n) === id);
    if (!scene) throw new Error(`${name}: сцена ${id} не найдена в scenes.json`);
    scene.audio = `assets/vo/scene-${nn}.mp3`;
    scene.audioDuration = Number(audioDuration.toFixed(2));
    scene.duration = duration;
  }
  writeFileSync(scenesPath(name), JSON.stringify(scenes, null, 2) + '\n');
  const total = scenes.reduce((a, s) => a + s.duration, 0);
  console.log(`  ${name} build-vo: ${ids.length} сцен, ${total.toFixed(1)} с`);
};

const syncDur = (name: string) => {
  const scenes = JSON.parse<Scene[]>(readFileSync(scenesPath(name), 'utf8'));
  for (const s of scenes) {
    const nn = String(s.n).padStart(2, '0');
    const file = resolve(filmDir(name), `compositions/scene-${nn}.html`);
    const src = readFileSync(file, 'utf8');
    const next = src
      .replace(
        new RegExp(`(<div data-composition-id="scene-${nn}"[^>]*data-duration=")[^"]+(")`),
        `$1${s.duration}$2`,
      )
      .replace(
        new RegExp(`(const S = Kit\\.scene\\("${nn}"\\), DUR = )[\\d.]+`),
        `$1${s.duration}`,
      );
    if (next !== src) {
      writeFileSync(file, next);
      console.log(`  ${name} scene-${nn}: ${s.duration} с`);
    }
  }
};

const runStep = (name: string, step: string) => {
  const dir = filmDir(name);
  const tool = resolve(dir, `tools/${step}.ts`);
  if (!existsSync(tool)) {
    console.log(`  ${name} ${step}: пропуск (нет инструмента)`);
    return;
  }
  const args =
    step === 'build-index' ? [tool, '.'] : step === 'make-vtt' ? [tool, `../${name}.vtt`] : [tool];
  sh('node', args, { cwd: dir });
};

const reusedFilms = (cfg: Film) => [
  ...(cfg.sharedFrom ? [cfg.sharedFrom] : []),
  ...Object.values(cfg.reuse ?? {}).map((r) => r.film),
];

const runFilm = (name: string, cfg: Film, force: boolean) => {
  console.log(`\n${name}`);
  const { blocks, ids, generated } = ensureV3(name, cfg, force);
  if (generated.length) console.log(`  синтезировано/скопировано блоков: ${generated.join(',')}`);
  buildVo(name, cfg);
  syncDur(name);
  for (const step of ['build-captions', 'build-titles', 'make-vtt', 'make-chapters', 'build-index'])
    runStep(name, step);
  const scenes = JSON.parse<Scene[]>(readFileSync(scenesPath(name), 'utf8'));
  const speech = scenes.reduce((a, s) => a + (s.audioDuration ?? 0), 0);
  const chars = ids.reduce((a, id) => a + blocks[id]!.length, 0);
  return { name, blocks: ids.length, chars, speech };
};

const dry = (only: string[]) => {
  console.log('voice-landing --dry: план озвучки (без сети)');
  let totalBlocks = 0;
  const seen = new Set<string>();
  const rows = [];
  for (const cfg of FILMS.filter((f) => only.includes(f.name))) {
    const { blocks, ids } = readBlocks(cfg.name);
    const chars = ids.reduce((a, id) => a + blocks[id]!.length, 0);
    ids.forEach((id) => seen.add(blocks[id]!));
    rows.push({ name: cfg.name, blocks: ids.length, chars, ids: ids.join(',') });
    totalBlocks += ids.length;
  }
  for (const r of rows) console.log(`${r.name}: блоков ${r.blocks} (${r.ids}), знаков ${r.chars}`);
  const uniqueChars = [...seen].reduce((a, t) => a + t.length, 0);
  console.log(`шаги: ${STEPS.join(' → ')}`);
  console.log(`итого: блоков ${totalBlocks}, знаков ${uniqueChars} (уникальных)`);
  if (uniqueChars > 3500) {
    console.error(`STOP: ${uniqueChars} знаков уникальных — больше 3500, нужно согласование`);
    process.exit(0);
  }
};

const usage = () =>
  console.log(
    'Использование: node video/voice-landing.ts [--only=landing-overview,landing-before-after,landing-enabling] [--synthesize] [--overwrite-scenes] [--force] [--dry]',
  );

if (process.argv[2] === '--selftest') {
  const { blocks, ids } = readBlocks('landing-overview');
  if (!ids.includes('1') || !blocks['2']!.includes('человек'))
    throw new Error('selftest: парсинг не совпадает');
  const unique = new Set(Object.values(blocks));
  if (unique.size !== ids.length) throw new Error('selftest: unique mismatch');
  console.log('voice-landing: ok');
  process.exit(0);
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  usage();
  process.exit(0);
}
const onlyArg = args.find((a) => a.startsWith('--only'));
const only = onlyArg
  ? (onlyArg.split('=')[1]?.split(',') ?? [])
  : FILMS.filter((f) => existsSync(scenesPath(f.name))).map((f) => f.name);
const bad = only.filter((f) => !FILMS.some((x) => x.name === f));
if (bad.length || !only.length) {
  console.error(
    `неизвестный ролик: ${bad.join(',') || '—'} (есть ${FILMS.map((f) => f.name).join(',')})`,
  );
  process.exit(1);
}
const force = args.includes('--force');
const synthesize = args.includes('--synthesize');
const overwriteScenes = args.includes('--overwrite-scenes');

if (args.includes('--dry')) {
  dry(only);
} else {
  const selected = FILMS.filter((f) => only.includes(f.name));
  if (!force) {
    try {
      for (const cfg of selected)
        for (const film of new Set([cfg.name, ...reusedFilms(cfg)])) assertSourcesRestored(film);
    } catch (e) {
      console.error((e! as { message?: string }).message);
      process.exit(1);
    }
  }
  let needsSynthesis;
  try {
    needsSynthesis = checkSynthesis({
      films: synthesisFilms(selected),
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
  for (const cfg of selected) {
    try {
      results.push(runFilm(cfg.name, cfg, force));
    } catch (e) {
      console.error((e! as { message?: string }).message);
      process.exit(1);
    }
  }
  console.log('\nролик | блоков | знаков | речь, с');
  for (const r of results) {
    console.log(`${r.name} | ${r.blocks} | ${r.chars} | ${r.speech ? r.speech.toFixed(1) : '—'}`);
  }
}
type Scene = { n: string | number; duration: number; audioDuration?: number; audio?: string };
type Times = { character_start_times_seconds: number[]; character_end_times_seconds: number[] };
declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
