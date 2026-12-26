import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkVisualChapterBounds } from './support/english-tracks.ts';

await test('dub cues stay inside the visual chapter selected by the Russian cue start', () => {
  const chapters = [
    { n: 0, chapter: 'Main', start: 0 },
    { n: 1, chapter: 'Next scene', start: 10 },
  ];
  const russian = [
    { start: 9, end: 9.5, text: 'main' },
    { start: 10.2, end: 10.5, text: 'last' },
  ];
  const mainCue = { start: 9, end: 9.9, text: 'main' };
  const lastCue = { start: 10.2, end: 20, text: 'last' };
  const validEnglish = [mainCue, lastCue];
  checkVisualChapterBounds({
    track: 'video/sample/sample.en.vtt',
    slug: 'sample',
    russian,
    english: validEnglish,
    chapters,
    duration: 20,
  });
  const checkThrows = (english: typeof validEnglish, message: RegExp) => {
    assert.throws(() => {
      checkVisualChapterBounds({
        track: 'video/sample/sample.en.vtt',
        slug: 'sample',
        russian,
        english,
        chapters,
        duration: 20,
      });
    }, message);
  };
  checkThrows(
    [{ ...mainCue, end: 10.01 }, lastCue],
    /sample\) cue 1: ends at 10\.010 past next visual chapter "Next scene" start boundary 10\.000 s/u,
  );
  checkThrows(
    [mainCue, { ...lastCue, start: 9.99 }],
    /sample\) cue 2: starts at 9\.990 before visual chapter "Next scene" start boundary 10\.000 s/u,
  );
  checkThrows(
    [mainCue, { ...lastCue, end: 20.01 }],
    /sample\) cue 2: ends at 20\.010 past manifest\.duration 20\.000 s after final visual chapter "Next scene"/u,
  );
});
