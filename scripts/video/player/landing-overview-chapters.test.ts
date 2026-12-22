import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { assertMasterPin } from './guide-video-test-support.ts';
import {
  isRecord,
  num,
  readFilmFixture,
  r3,
  startOf,
  vttBlocks,
} from './landing-route-test-support.ts';
import { mediaUrl } from '../release/media-release.ts';

const { read, readJson, chapters, durations, total, mediaSums } = readFilmFixture(
  resolve(import.meta.dirname, '../../../video/landing-overview-sections'),
  'landing-overview-sections',
);

const TITLES = [
  'Обзор страницы',
  'Карта PDLC',
  'Как встроить ИИ',
  'Команда развития',
  'Разделы страницы',
  'С чего начать',
];

await test('overview: 6 глав по сценам обзора', () => {
  assert.equal(chapters.length, 6);
  assert.deepEqual(
    chapters.map((c) => c.title),
    TITLES,
  );
  assert.deepEqual(
    chapters.map((c) => c.n),
    Array.from({ length: 6 }, (_, i) => i + 1),
  );
});

await test('overview: главы монотонны, смежны и заканчиваются концом ролика', () => {
  assert.equal(chapters[0]?.start, 0);
  chapters.forEach((c, i) => {
    assert.ok(c.end > c.start, `глава ${String(c.n)}: конец после начала`);
    if (i > 0)
      assert.equal(c.start, chapters[i - 1]?.end, `глава ${String(c.n)}: стык с предыдущей`);
  });
  const last = chapters.at(-1)?.end ?? Infinity;
  assert.ok(last <= 87.3, `конец ролика ${String(last)} с`);
  assert.equal(last, total, 'конец равен сумме длительностей сцен');
});

await test('overview: начало главы — старт сцены или начало реплики VTT', () => {
  const boundaries: number[] = [];
  let t = 0;
  for (const duration of durations) {
    boundaries.push(r3(t));
    t += duration;
  }
  const cues = vttBlocks(read('landing-overview-sections.vtt')).map(startOf);
  for (const c of chapters) {
    assert.ok(
      boundaries.includes(c.start) || cues.includes(c.start),
      `глава ${String(c.n)} «${c.title}» на ${String(c.start)} с`,
    );
  }
});

await test('overview: манифест sections пинует web v6 и master v5b (мастер утерян, пин сохранён), 21 реплика и 6 глав', () => {
  const manifest = readJson('video-manifest.json');
  const master = manifest['master'];
  assert.ok(isRecord(master), 'master — объект');
  const sha256 = String(manifest['sha256']);
  const masterSha = String(master['sha256']);
  const sums = mediaSums();
  assert.equal(
    sums.get('./film/renders/landing-overview-sections-v6-720p.mp4'),
    sha256,
    'web-пин совпадает с MEDIA.sha256 (сборка v6 720p)',
  );
  assert.equal(
    sums.get('./film/renders/landing-overview-sections-v5b-1080p.mp4'),
    masterSha,
    'master-пин совпадает с MEDIA.sha256 (рендер v5b 1080p)',
  );
  assert.equal(manifest['version'], sha256.slice(0, 12));
  assert.equal(num(manifest, 'size'), 3384185);
  assert.equal(num(master, 'size'), 18841011);
  assert.equal(manifest['url'], mediaUrl('landing-overview.mp4', sha256));
  // The 1080p master was lost before the Mac handover: its pin stays, the release URL is gone.
  assertMasterPin(master);
  assert.equal(num(manifest, 'duration'), 87.3);
  const cues = [...read('landing-overview-sections.vtt').matchAll(/-->/gu)].length;
  assert.equal(cues, 21, 'субтитры — 21 реплика');
  // The removed section is gone from the voice text, subtitles, chapters and scene 5 frames.
  for (const file of [
    'landing-overview-sections.vtt',
    'landing-overview-sections.chapters.vtt',
    'film/work/vo-input.md',
    'film/work/scenes/05.js',
  ])
    assert.doesNotMatch(read(file), /Среда\s+и\s+контуры/u, file);
  assert.equal(num(manifest, 'captions'), cues);
  const chapterBlocks = vttBlocks(read('landing-overview-sections.chapters.vtt')).length;
  assert.equal(chapterBlocks, 6, 'главы — 6');
  assert.equal(num(manifest, 'chapters'), chapterBlocks);
});

await test('overview: chapters.vtt совпадает с chapters.json и не содержит MCP', () => {
  const raw = read('landing-overview-sections.chapters.vtt');
  const blocks = vttBlocks(raw);
  assert.equal(blocks.length, 6);
  blocks.forEach((lines, i) => {
    assert.equal(lines[2], chapters[i]?.title);
    assert.equal(startOf(lines), chapters[i]?.start);
  });
  assert.ok(!/MCP/iu.test(raw));
});
