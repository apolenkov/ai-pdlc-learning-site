#!/usr/bin/env node
// Voicing film blocks: one ElevenLabs request per block, request stitching (course-video voicing rules).
// node tools/voice-p4.ts <output-dir> <id,id,…|all> # p4: 0m, 0, 0b, 1–6
// STORYBOARD=<storyboard path> node tools/voice-p4.ts …
//   node tools/voice-p4.ts --selftest
// Voice, model and speed are shared across all blocks. Block i gets previous_request_ids=[id of block i-1] (if that was voiced
// in the same run, otherwise previous_text — the tail of the previous block) and next_text — the start of the next one.
// The key and proxy come from `elevenlabs-key` and are passed to curl via a config from stdin (they never appear in process arguments).
// P4: 0m (map, "0m"), 0 (intro), 0b ("0b"), 1–5 (parts), 6 (finale). Output: <dir>/block-N.mp3, block-N.alignment.json, block-N.request-id.
declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string, reviver?: (key: string, value: T) => T): T;
};
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VOICE = 'zWSsRd3J6WyZFl12aGMB';
export const MODEL = 'eleven_v4';
export const SPEED = 0.95; // P4: rate 0.95 per coordinator decision (shared voice.ts stays 0.85)

/**
 * { "0": text, "0b": text, "1": …, "10": text } from the storyboard (**N. Title** text); "0b" in
 * the storyboard maps to id "0b".
 */
const blockEntry = (m: RegExpExecArray): [string, string] | null =>
  m[1] === undefined || m[2] === undefined
    ? null
    : [m[1].replace('б', 'b').replace('м', 'm'), m[2]];

export const parseBlocks = (md: string): Record<string, string> => {
  const body = md.includes('## Оценка') ? md.slice(0, md.indexOf('## Оценка')) : md;
  return Object.fromEntries(
    [...body.matchAll(/^\*\*(\d+[бм]?)\. [^*]+\*\* (.+)$/gm)]
      .map(blockEntry)
      .filter((e): e is [string, string] => e !== null),
  );
};
/** Block order in the film: 0, 0b, 1, …, 10. */
const ORDER_OFFSET: Record<string, number> = { b: 0.5, m: -0.5 };
const orderKey = (id: string): number => parseFloat(id) + (ORDER_OFFSET[id.slice(-1)] ?? 0);
export const blockOrder = (ids: string[]): string[] =>
  [...ids].sort((a, b) => orderKey(a) - orderKey(b));

export interface PreviousTake {
  block: string;
  requestId: string | null;
}
interface StitchContext {
  previous_request_ids?: string[];
  previous_text?: string;
  next_text?: string;
}

/** Stitch only to the immediate neighbour in the complete film, never across omitted scenes. */
export const stitchingContext = (
  blocks: Record<string, string>,
  id: string,
  previous: PreviousTake | null,
): StitchContext => {
  const order = blockOrder(Object.keys(blocks));
  const at = order.indexOf(id);
  assert(at >= 0, `Неизвестный блок ${id}`);
  const prev = order[at - 1];
  const nextText = blocks[order.at(at + 1) ?? ''];
  const nextPart: StitchContext = nextText ? { next_text: nextText.slice(0, 400) } : {};
  if (previous?.requestId && previous.block === prev)
    return { previous_request_ids: [previous.requestId], ...nextPart };
  if (prev === undefined) return nextPart;
  const prevText = blocks[prev];
  if (!prevText) throw new Error(`Нет текста блока ${prev} в storyboard`);
  return { previous_text: prevText.slice(-400), ...nextPart };
};

const key = (cmd: string) => spawnSync('elevenlabs-key', [cmd], { encoding: 'utf8' }).stdout.trim();

const call = (
  body: object,
  tmp: string,
): { json: { audio_base64: string; alignment: object }; requestId: string | undefined } => {
  const reqFile = join(tmp, 'req.json'),
    outFile = join(tmp, 'out.json'),
    hdrFile = join(tmp, 'hdr.txt');
  writeFileSync(reqFile, JSON.stringify(body));
  // Direct access to the proxy is closed: with ELEVENLABS_PREPROXY (e.g. socks5h://127.0.0.1:1280, xray) curl goes to it as a chain.
  const pre = process.env.ELEVENLABS_PREPROXY
    ? `preproxy = "${process.env.ELEVENLABS_PREPROXY}"\n`
    : '';
  const cfg = `${pre}proxy = "${key('proxy')}"\nheader = "xi-api-key: ${key('get')}"\nheader = "Content-Type: application/json"\n`;
  const r = spawnSync(
    'curl',
    [
      '-sS',
      '-K',
      '-',
      '-m',
      '300',
      '-D',
      hdrFile,
      '-o',
      outFile,
      '--data-binary',
      `@${reqFile}`,
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps`,
    ],
    { input: cfg, encoding: 'utf8' },
  );
  const headers = readFileSync(hdrFile, 'utf8');
  const status = /^HTTP\/[\d.]+ (\d+)/m.exec(headers)?.[1];
  const text = readFileSync(outFile, 'utf8');
  if (r.status !== 0 || status !== '200')
    throw new Error(`ElevenLabs ${status ?? 'нет ответа'}: ${(r.stderr || text).slice(0, 300)}`);
  return { json: JSON.parse(text), requestId: /^request-id: (\S+)/im.exec(headers)?.[1] };
};

if (process.argv[2] === '--selftest') {
  const b = parseBlocks(
    '# x\n\n## Текст диктора\n\n**0м. Карта** Карта.\n**0. Интро** Один. Два.\n**0б. Ещё** Ноль б.\n**10. Финал** Три.\n\n## Оценка\n**3. Нет** Не блок.\n',
  );
  assert.deepEqual(b, { '0m': 'Карта.', 0: 'Один. Два.', '0b': 'Ноль б.', 10: 'Три.' });
  assert.deepEqual(blockOrder(['10', '1', '0b', '0', '0m']), ['0m', '0', '0b', '1', '10']);
  const neighbours = { 2: 'Два.', 3: 'Три.', 4: 'Четыре.', 5: 'Пять.', 6: 'Шесть.' };
  assert.deepEqual(stitchingContext(neighbours, '3', null), {
    previous_text: 'Два.',
    next_text: 'Четыре.',
  });
  assert.deepEqual(stitchingContext(neighbours, '5', { block: '3', requestId: 'req-3' }), {
    previous_text: 'Четыре.',
    next_text: 'Шесть.',
  });
  assert.deepEqual(stitchingContext(neighbours, '5', { block: '4', requestId: 'req-4' }), {
    previous_request_ids: ['req-4'],
    next_text: 'Шесть.',
  });
  assert.deepEqual(stitchingContext(neighbours, '5', { block: '4', requestId: null }), {
    previous_text: 'Четыре.',
    next_text: 'Шесть.',
  });
  assert.throws(() => stitchingContext(neighbours, '99', null), /Неизвестный блок/);
  console.log('voice: ok (parse/order + 5 stitching checks; no API)');
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [outDir, which] = process.argv.slice(2);
  if (!outDir || !which)
    throw new Error('Использование: node tools/voice-p4.ts <каталог> <id,id|all>');
  const blocks = parseBlocks(
    readFileSync(
      process.env.STORYBOARD ??
        resolve(dirname(fileURLToPath(import.meta.url)), '../../storyboard.md'),
      'utf8',
    ),
  );
  const ids = which === 'all' ? blockOrder(Object.keys(blocks)) : which.split(',');
  assert(ids.length > 0 && new Set(ids).size === ids.length, 'Нужны неповторяющиеся ID блоков');
  ids.forEach((id) => {
    assert(Object.hasOwn(blocks, id), `Неизвестный блок ${id}`);
  });
  mkdirSync(outDir, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'voice-'));
  try {
    let prevId: string | null = null,
      previousBlock = null;
    for (const id of ids) {
      const context = stitchingContext(blocks, id, {
        block: previousBlock ?? '',
        requestId: prevId,
      });
      const body = {
        text: blocks[id],
        model_id: MODEL,
        language_code: 'ru',
        voice_settings: { speed: SPEED },
        ...context,
      };
      const { json, requestId } = call(body, tmp);
      writeFileSync(join(outDir, `block-${id}.mp3`), Buffer.from(json.audio_base64, 'base64'));
      writeFileSync(join(outDir, `block-${id}.alignment.json`), JSON.stringify(json.alignment));
      writeFileSync(join(outDir, `block-${id}.request-id`), `${String(requestId)}\n`);
      console.log(
        `блок ${id}: ${blocks[id]!.length} зн., request-id ${String(requestId)}${context.previous_request_ids ? ' (после ' + prevId!.slice(0, 8) + ')' : ''}`,
      );
      prevId = requestId ?? null;
      previousBlock = id;
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
