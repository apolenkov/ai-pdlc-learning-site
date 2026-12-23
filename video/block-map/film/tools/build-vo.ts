#!/usr/bin/env node
// Two voices over one picture: node tools/build-vo.ts
// Evens out the pauses of every block, then lets both voices start each narration row together: the voice that
// is ahead waits in the pause before the row. Writes scene-N.mp3 and scene-N.alignment.json for each voice,
// scene-NN.alignment.js (the English words drive the picture) and scenes.json. The recordings stay as they are.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  BLOCKS,
  FILM,
  readAlignment,
  readNarration,
  rowTimes,
  VOICES,
  voiceDir,
  type Block,
  type Row,
  type Voice,
} from './narration.ts';
import {
  apply,
  decode,
  encode,
  mapTime,
  normalize,
  SR,
  type Alignment,
  type Op,
} from './vo-normalize.ts';

/** Part titles lie on the quiet end of the scene before them. */
const TITLE = 2;
const PARTS = 5;
const TITLES: Readonly<Record<Block, string>> = {
  '0m': 'Welcome',
  '0': 'Course map',
  '1': 'What the map shows',
  '2': 'Where to start',
  '3': 'Choosing a route',
  '4': 'Returning to the map',
  '5': 'At your own pace',
  '6': 'What is next',
};
const INTRO = 'Introduction';
/** Quiet end of a scene that no part title follows, seconds. */
const TAILS: Partial<Record<Block, number>> = { '0m': 1.5, '5': 1.5, '6': 4.5 };
/** Extra pause before a row, seconds: a phrase was cut out of both recordings there and the joint needs air. */
const JOINTS: Partial<Record<Block, Readonly<Record<number, number>>>> = { '1': { 8: 0.2 } };

interface Track {
  pcm: Int16Array;
  align: Alignment;
}

/** The quietest 10 ms shortly before the time: a pause added there is not heard as a cut. */
const quietBefore = (pcm: Int16Array, time: number): number => {
  const step = Math.round(SR / 100);
  const last = Math.round(time * SR);
  let best = last;
  let lowest = Infinity;
  for (let from = Math.max(0, last - 25 * step); from < last; from += step) {
    const loudness = pcm.subarray(from, from + step).reduce((sum, v) => sum + Math.abs(v), 0);
    if (loudness <= lowest) [lowest, best] = [loudness, from + step / 2];
  }
  return best / SR;
};

/** Pauses that bring both voices to the start of each row at the same moment. */
export const pausesBetweenRows = (
  starts: Readonly<Record<Voice, readonly number[]>>,
): Record<Voice, number[]> => {
  const pauses: Record<Voice, number[]> = { ru: [], en: [] };
  starts.ru.slice(1).forEach((_, i) => {
    const length = (voice: Voice) => (starts[voice][i + 1] ?? 0) - (starts[voice][i] ?? 0);
    const longest = Math.max(length('ru'), length('en'));
    for (const voice of VOICES) pauses[voice].push(longest - length(voice));
  });
  return pauses;
};

const evenOut = (voice: Voice, block: Block): Track => {
  const path = resolve(voiceDir(voice), `scene-${block}.mp3`);
  const { align } = normalize(
    resolve(voiceDir(voice), `block-${block}.mp3`),
    readAlignment(voice, `block-${block}`),
    path,
  );
  return { pcm: decode(path), align };
};

const withPauses = (
  { pcm, align }: Track,
  starts: readonly number[],
  pauses: readonly number[],
): Track => {
  const ops: Op[] = pauses.flatMap((len, i) => {
    if (len < 0.01) return [];
    const at = quietBefore(pcm, starts[i + 1] ?? 0);
    return [{ start: at, end: at, len }];
  });
  const move = (times: readonly number[]) => times.map((t) => Number(mapTime(ops, t).toFixed(4)));
  return {
    pcm: apply(pcm, ops),
    align: {
      characters: align.characters,
      character_start_times_seconds: move(align.character_start_times_seconds),
      character_end_times_seconds: move(align.character_end_times_seconds),
    },
  };
};

const buildBlock = (block: Block, rows: readonly Row[]): number => {
  const tracks = { ru: evenOut('ru', block), en: evenOut('en', block) };
  const startsOf = (voice: Voice) =>
    rowTimes(rows, voice, tracks[voice].align).map(({ start }) => start);
  const starts = { ru: startsOf('ru'), en: startsOf('en') };
  const pauses = pausesBetweenRows(starts);
  const lengths = VOICES.map((voice) => {
    const waits = pauses[voice].map((len, i) => len + (JOINTS[block]?.[i + 1] ?? 0));
    const track = withPauses(tracks[voice], starts[voice], waits);
    encode(track.pcm, resolve(voiceDir(voice), `scene-${block}.mp3`));
    const json = JSON.stringify(track.align);
    writeFileSync(resolve(voiceDir(voice), `scene-${block}.alignment.json`), json);
    if (voice === 'en') {
      const id = JSON.stringify(block.padStart(2, '0'));
      writeFileSync(
        resolve(FILM, `assets/vo/scene-${block.padStart(2, '0')}.alignment.js`),
        `window.ALIGN = window.ALIGN || {};\nwindow.ALIGN[${id}] = ${json};\n`,
      );
    }
    return track.pcm.length / SR;
  });
  return Math.max(...lengths);
};

const isPart = (block: Block): boolean => /^[1-5]$/u.test(block);

const sceneEntries = (block: Block, speech: number): object[] => {
  const title = TITLES[block];
  const header = { mode: 'parts', total: PARTS };
  const step = isPart(block) ? Number(block) : null;
  const chapter = block === '0m' || block === '0' ? INTRO : title;
  const scene = {
    n: block === '0m' ? block : Number(block),
    duration: Math.ceil((speech + (TAILS[block] ?? TITLE)) * 10) / 10,
    chapter,
    step,
    title,
    audio: `assets/vo-en/scene-${block}.mp3`,
    header,
    audioDuration: Number(speech.toFixed(2)),
  };
  if (step === null) return [scene];
  const card = {
    id: `t${block}`,
    kind: 'title',
    of: step,
    overlay: true,
    tail: true,
    duration: TITLE,
  };
  return [{ ...card, chapter, step, title, audio: null, header }, scene];
};

if (import.meta.main) {
  const narration = readNarration();
  const scenes = BLOCKS.flatMap((block) =>
    sceneEntries(block, buildBlock(block, narration[`block-${block}`] ?? [])),
  );
  writeFileSync(resolve(FILM, 'scenes.json'), `${JSON.stringify(scenes, null, 2)}\n`);
}
