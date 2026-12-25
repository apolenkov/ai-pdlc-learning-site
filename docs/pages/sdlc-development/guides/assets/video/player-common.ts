import { playerCopy } from './player-copy.ts';
import type { Chapter } from './player-types.ts';

const SECONDS_IN_MINUTE = 60;

export const clock = (seconds: number): string => {
  const minutes = Math.floor(seconds / SECONDS_IN_MINUTE);
  const rest = String(Math.floor(seconds % SECONDS_IN_MINUTE)).padStart(2, '0');
  return `${minutes}:${rest}`;
};
// Steps start one second before the speech so the first word is not cut off.
export const lead = (chapter: Chapter): number => Math.max(chapter.start, chapter.speechStart - 1);
// Step anchors are not uniform (step-03, git-ignore, ...): the chapter's pageStep is the N-th item of the step list; film and page step counts may differ.
export const stepItem = (chapter: Chapter, stepMode: boolean): HTMLElement | undefined =>
  !stepMode || !chapter.pageStep
    ? undefined
    : document.querySelectorAll<HTMLElement>('#work-steps .step-list > li')[chapter.pageStep - 1];
export const label = (chapter: Chapter, stepMode: boolean): string => {
  const { step, part } = playerCopy();
  return chapter.step
    ? `${stepMode ? step : part} ${chapter.step} · ${chapter.title}`
    : chapter.title;
};
