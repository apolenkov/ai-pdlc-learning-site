#!/usr/bin/env node
// Two films with one picture after the render: node tools/assemble.ts
// Takes the picture of renders/block-map.mp4 as it is and lays each voice over it by scenes.json, at the loudness
// of the other course films. Output: renders/block-map.ru.mp4 and renders/block-map.en.mp4.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { FILM, VOICES, voiceDir, type Voice } from './narration.ts';

interface Scene {
  readonly n?: string | number;
  readonly duration: number;
  readonly overlay?: boolean;
}

const PICTURE = resolve(FILM, 'renders/block-map.mp4');
const RATE = 48_000;
const LOUDNESS = 'loudnorm=I=-16:TP=-2.5:LRA=11';
type Measured = Readonly<
  Record<'input_i' | 'input_tp' | 'input_lra' | 'input_thresh' | 'target_offset', string>
>;

/** Scenes that speak, with their start in the film; part titles lie over the scene before them. */
const speechStarts = (scenes: readonly Scene[]): { n: string; start: number }[] => {
  let start = 0;
  return scenes.flatMap((scene) => {
    if (scene.overlay) return [];
    const at = start;
    start += scene.duration;
    return [{ n: String(scene.n), start: at }];
  });
};

const scenes = (JSON.parse as (text: string) => Scene[])(
  readFileSync(resolve(FILM, 'scenes.json'), 'utf8'),
);
const speech = speechStarts(scenes);
const length = scenes.reduce((sum, scene) => sum + (scene.overlay ? 0 : scene.duration), 0);

const voiceInputs = (voice: Voice): string[] =>
  speech.flatMap(({ n }) => ['-i', resolve(voiceDir(voice), `scene-${n}.mp3`)]);

/** All scenes of one voice on a single track as long as the film. */
const track = (firstInput: number, loudness: string): string => {
  const placed = speech.map(({ start }, i) => {
    const delay = Math.round(start * RATE);
    return `[${firstInput + i}:a]aresample=${RATE},adelay=${delay}S:all=1[s${i}]`;
  });
  const all = speech.map((_, i) => `[s${i}]`).join('');
  const mix = `amix=inputs=${speech.length}:normalize=0,apad=whole_dur=${length.toFixed(3)}`;
  return [...placed, `${all}${mix},${loudness},aresample=${RATE}[voice]`].join(';');
};

const measure = (voice: Voice): Measured => {
  const graph = track(0, `${LOUDNESS}:print_format=json`);
  const args = ['-hide_banner', ...voiceInputs(voice), '-filter_complex', graph];
  const { stderr } = spawnSync('ffmpeg', [...args, '-map', '[voice]', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const json = /\{[^{}]*"target_offset"[^{}]*\}/u.exec(stderr)?.[0];
  if (!json) throw new Error(`ffmpeg did not measure the ${voice} voice:\n${stderr}`);
  return (JSON.parse as (text: string) => Measured)(json);
};

const build = (voice: Voice): void => {
  const m = measure(voice);
  const known = [
    `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}`,
    `measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
  ].join(':');
  const output = resolve(FILM, `renders/block-map.${voice}.mp4`);
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-y', '-i', PICTURE, ...voiceInputs(voice)],
    ...['-filter_complex', track(1, `${LOUDNESS}:${known}`), '-map', '0:v', '-map', '[voice]'],
    ...['-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ac', '1', '-t', length.toFixed(3)],
    ...['-map_metadata', '-1', '-movflags', '+faststart', output],
  ]);
  process.stdout.write(`${output}\n`);
};

for (const voice of VOICES) build(voice);
