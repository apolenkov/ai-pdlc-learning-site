#!/usr/bin/env node
// Explicitly selected blocks: node tools/voice.ts <dir> <id,id,…> (pilot: 5).
// STORYBOARD=<path> overrides the storyboard. Key/proxy — stdin curl only.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VOICE = 'zWSsRd3J6WyZFl12aGMB';
export const MODEL = 'eleven_v4';
export const SPEED = 0.85;
const defaultStoryboard = resolve(dirname(fileURLToPath(import.meta.url)), '../../storyboard.md');
const normalizeId = (id: string) => id.replace('б', 'b').replace('м', 'm');
const validId = (id: string) => /^(?:0[bm]|0|[1-9]\d*)$/.test(id);

export const parseBlocks = (md: string): Record<string, string> => {
  const body = md.includes('## Оценка') ? md.slice(0, md.indexOf('## Оценка')) : md;
  const blocks: Record<string, string> = {};
  for (const match of body.matchAll(/^\*\*(\d+[бмbm]?)\. [^*]+\*\* (.*)$/gm)) {
    const rawId = match[1] ?? '';
    const text = match[2] ?? '';
    const id = normalizeId(rawId);
    if (!validId(id) || Object.hasOwn(blocks, id) || !text.trim())
      throw new Error(`Некорректный или повторный блок storyboard: ${id}`);
    blocks[id] = text;
  }
  return blocks;
};

const idWeight = (id: string): number => {
  if (id.endsWith('b')) return 0.5;
  if (id.endsWith('m')) return -0.5;
  return 0;
};

export const blockOrder = (ids: string[]): string[] =>
  [...ids].sort((a, b) => parseFloat(a) + idWeight(a) - (parseFloat(b) + idWeight(b)));

/** An empty selection and all are not permission to generate the whole film. */
export const selectIds = (selectedIds: unknown, knownIds: string[]): string[] => {
  const values = typeof selectedIds === 'string' ? selectedIds.split(',') : selectedIds;
  if (!Array.isArray(values) || !values.length)
    throw new Error('Нужны явно выбранные ID блоков, не all');
  const seen = new Set();
  return values.map((value) => {
    if (typeof value !== 'string') throw new Error('ID блока должен быть строкой');
    const id = normalizeId(value);
    if (!validId(id) || !knownIds.includes(id))
      throw new Error(`Неизвестный или некорректный выбранный ID: ${value}`);
    if (seen.has(id)) throw new Error(`Повторный выбранный ID: ${id}`);
    seen.add(id);
    return id;
  });
};

const textOf = (blocks: Record<string, string>, id: string): string => {
  const text = blocks[id];
  if (text === undefined) throw new Error(`Нет текста блока ${id}`);
  return text;
};

export const requestBody = (
  blocks: Record<string, string>,
  id: string,
  previousGenerated: { id: string; requestId: string } | null = null,
): VoiceRequest => {
  const order = blockOrder(Object.keys(blocks));
  const [selected] = selectIds([id], order);
  if (selected === undefined) throw new Error(`Блок ${id} не найден среди блоков`);
  const at = order.indexOf(selected);
  const previousId = order[at - 1],
    nextId = order[at + 1];
  const body: VoiceRequest = {
    text: textOf(blocks, selected),
    model_id: MODEL,
    language_code: 'ru',
    voice_settings: { speed: SPEED },
  };
  const prevRequest =
    previousGenerated !== null && previousGenerated.id === previousId && previousGenerated.requestId
      ? previousGenerated.requestId
      : undefined;
  if (previousId !== undefined) {
    if (prevRequest !== undefined) body.previous_request_ids = [prevRequest];
    else body.previous_text = textOf(blocks, previousId).slice(-400);
  }
  if (nextId !== undefined) body.next_text = textOf(blocks, nextId).slice(0, 400);
  return body;
};

const key = (cmd: string): string => {
  const result = spawnSync('elevenlabs-key', [cmd], { encoding: 'utf8' });
  if (result.status !== 0 || !result.stdout.trim())
    throw new Error('elevenlabs-key: не удалось получить настройку');
  return result.stdout.trim();
};

const call = (body: VoiceRequest, tmp: string) => {
  const reqFile = join(tmp, 'req.json'),
    outFile = join(tmp, 'out.json'),
    hdrFile = join(tmp, 'hdr.txt');
  writeFileSync(reqFile, JSON.stringify(body));
  const pre = process.env.ELEVENLABS_PREPROXY
    ? `preproxy = "${process.env.ELEVENLABS_PREPROXY}"\n`
    : '';
  const cfg = `${pre}proxy = "${key('proxy')}"\nheader = "xi-api-key: ${key('get')}"\nheader = "Content-Type: application/json"\n`;
  const result = spawnSync(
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
  if (result.status !== 0) throw new Error('ElevenLabs: сбой curl');
  const headers = readFileSync(hdrFile, 'utf8');
  // With proxy CONNECT the last HTTP line refers to the API response.
  const status = [...headers.matchAll(/^HTTP\/[\d.]+ (\d+)/gm)].at(-1)?.[1];
  if (status !== '200') throw new Error(`ElevenLabs: HTTP ${status ?? 'нет ответа'}`);
  let json: VoiceResponse;
  try {
    json = JSON.parse(readFileSync(outFile, 'utf8'));
  } catch {
    throw new Error('ElevenLabs: некорректный JSON');
  }
  return { json, requestId: /^request-id: (\S+)/im.exec(headers)?.[1] };
};

/** Import does not call the API; request is injected for offline tests. */
export const generateVoice = ({
  outDir,
  selectedIds,
  storyboardPath = defaultStoryboard,
  request = call,
  log = console.log,
}: {
  outDir: string;
  selectedIds: unknown;
  storyboardPath?: string;
  request?: typeof call;
  log?: (message: string) => void;
}): string[] => {
  const blocks = parseBlocks(readFileSync(storyboardPath, 'utf8'));
  const ids = selectIds(selectedIds, Object.keys(blocks));
  if (typeof outDir !== 'string' || !outDir.trim()) throw new Error('Нужен каталог вывода');
  // Preflight of the whole set before mkdir, the key and the first request.
  const output = resolve(outDir);
  mkdirSync(output, { recursive: true });
  const tmp = mkdtempSync(join(output, '.voice-'));
  // Only the verified child output directory is deleted at the end.
  if (dirname(tmp) !== output || !tmp.startsWith(join(output, '.voice-')))
    throw new Error('Небезопасный путь временного каталога');
  try {
    let previousGenerated = null;
    for (const id of ids) {
      const body = requestBody(blocks, id, previousGenerated);
      const { json, requestId } = request(body, tmp);
      if (!json.audio_base64 || typeof requestId !== 'string' || !requestId.trim())
        throw new Error(`Блок ${id}: неполный ответ TTS`);
      const audio = Buffer.from(json.audio_base64, 'base64');
      const text = textOf(blocks, id);
      if (
        !audio.length ||
        !Array.isArray(json.alignment.characters) ||
        json.alignment.characters.join('') !== text
      )
        throw new Error(`Блок ${id}: звук или текст alignment не соответствует storyboard`);
      writeFileSync(join(output, `block-${id}.mp3`), audio);
      writeFileSync(join(output, `block-${id}.alignment.json`), JSON.stringify(json.alignment));
      writeFileSync(join(output, `block-${id}.request-id`), `${requestId}\n`);
      log(`блок ${id}: ${text.length} зн., request-id ${requestId}`);
      previousGenerated = { id, requestId };
    }
    return ids;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
};

export const selftest = (): void => {
  const blocks = parseBlocks(
    '**0м. Карта** Карта.\n**0. Интро** Один. Два.\n**0б. Ещё** Ноль б.\n**10. Финал** Три.\n\n## Оценка\n**3. Нет** Не блок.\n',
  );
  assert.deepEqual(blocks, { '0m': 'Карта.', 0: 'Один. Два.', '0b': 'Ноль б.', 10: 'Три.' });
  assert.deepEqual(blockOrder(['10', '1', '0b', '0', '0m']), ['0m', '0', '0b', '1', '10']);
  console.log('voice: ok');
};

export const main = (args = process.argv.slice(2)): string[] | undefined => {
  if (args.length === 1 && args[0] === '--selftest') {
    selftest();
    return;
  }
  if (args.length !== 2) throw new Error('Использование: node tools/voice.ts <каталог> <id,id,…>');
  const [outDir = '', selectedIds = ''] = args;
  return generateVoice({
    outDir,
    selectedIds,
    storyboardPath: process.env.STORYBOARD ?? defaultStoryboard,
  });
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

interface VoiceRequest {
  text: string;
  model_id: string;
  language_code: string;
  voice_settings: { speed: number };
  previous_request_ids?: string[];
  previous_text?: string;
  next_text?: string;
}
interface VoiceResponse {
  audio_base64: string;
  alignment: { characters: string[] };
}
declare const JSON: { parse(text: string): VoiceResponse; stringify: JSON['stringify'] };
