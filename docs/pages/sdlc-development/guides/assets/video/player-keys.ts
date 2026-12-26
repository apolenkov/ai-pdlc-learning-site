import { toggleCaption } from './caption-direction.ts';
import type { Chapter, PlayerPlayback } from './player-types.ts';

// Chapter keys of the player: n plays the next chapter, p the previous one.
const CHAPTER_MOVES = new Map<string, number>([
  ['n', 1],
  ['p', -1],
]);

export const bindVideoKeys = (
  video: HTMLVideoElement,
  chapters: Chapter[],
  playback: Pick<PlayerPlayback, 'current' | 'play'>,
): void => {
  const toggle = toggleCaption(video);
  const moveTo = (key: string): boolean => {
    const offset = CHAPTER_MOVES.get(key);
    if (offset === undefined) return false;
    const target = playback.current() + offset;
    if (!chapters[target]) return false;
    playback.play(target, false);
    return true;
  };
  video.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (moveTo(key) || (key === 'c' && toggle())) event.preventDefault();
  });
};
