import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { VideoManifest } from '../../release/video-manifest.ts';
import { playerData, type PlayerDataInput } from './guide-video-player-data.ts';
import type { VideoSpec } from './guide-video-spec.ts';

const spec: VideoSpec = {
  page: 'guides/index.html',
  manifest: 'guides/assets/video/video-manifest.json',
  vtt: 'block-0.ru.vtt',
  chapters: 'block-0.chapters.json',
  aria: 'Lesson video',
  poster: 'block-0.jpg',
  steps: false,
  playerTitle: 'Course overview',
};

const manifest: VideoManifest = {
  file: 'block-0-720p.mp4',
  sha256: 'a'.repeat(64),
  size: 1024,
  url: 'https://example.invalid/block-0-720p.mp4',
};

const base: PlayerDataInput = {
  spec,
  manifest,
  video: manifest,
  tracks: { vtt: 'block-0.ru.vtt', chapters: 'block-0.chapters.json' },
  chaptersBytes: Buffer.from('[]'),
  hasPoster: false,
};

await test('an optional player attribute appears with its value', () => {
  const html = playerData({ ...base, assetBase: 'assets/video/' });
  assert.match(html, /data-asset-base="assets\/video\/"/u);
  assert.match(html, /data-player-title="Course overview"/u);
});

await test('an empty value leaves the optional player attribute out', () => {
  const html = playerData({ ...base, assetBase: '', spec: { ...spec, playerTitle: '' } });
  assert.doesNotMatch(html, /data-asset-base/u, 'an empty asset base would poison the film path');
  assert.doesNotMatch(html, /data-player-title/u, 'an empty title is no title');
});
