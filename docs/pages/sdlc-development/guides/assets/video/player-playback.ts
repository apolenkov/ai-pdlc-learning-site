import { lead } from './player-common.ts';
import type { Chapter, PlayerElements, PlayerPlayback } from './player-types.ts';

const REFRESH_INTERVAL_MS = 100;

export const createPlayback = (elements: PlayerElements, chapters: Chapter[]): PlayerPlayback => {
  const { section, video, buttons, disclosure } = elements;
  disclosure?.addEventListener('toggle', () => {
    if (!disclosure.open && !video.paused) video.pause();
  });
  let stopAt: number | null = null;
  let timer = 0;
  const current = () => {
    let index = 0;
    chapters.forEach((chapter, i) => {
      if (video.currentTime >= chapter.start) index = i;
    });
    return index;
  };
  const play = (index: number, untilEnd: boolean): void => {
    const chapter = chapters[index];
    if (!chapter) throw new Error(`Lesson video has no chapter at index ${index}.`);
    stopAt = untilEnd ? chapter.end : null;
    video.currentTime = lead(chapter);
    if (disclosure) disclosure.open = true;
    section.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    void video.play().catch(() => undefined);
  };
  const refresh = () => {
    const index = current();
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    // Reaching the step end pauses; a manual seek past it cancels the limit instead.
    if (stopAt !== null && video.currentTime >= stopAt) {
      if (video.currentTime < stopAt + 1) video.pause();
      stopAt = null;
    }
  };
  video.addEventListener('timeupdate', refresh);
  video.addEventListener('play', () => {
    timer = window.setInterval(refresh, REFRESH_INTERVAL_MS);
  });
  video.addEventListener('pause', () => {
    window.clearInterval(timer);
  });
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      play(index, false);
    });
  });
  return { current, play, refresh };
};
