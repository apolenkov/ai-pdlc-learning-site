import { stepItem } from './player-common.ts';
import { playerCopy } from './player-copy.ts';
import type { Chapter } from './player-types.ts';

export const addStepControls = (
  chapters: Chapter[],
  stepMode: boolean,
  play: (index: number, untilEnd: boolean) => void,
) => {
  const copy = playerCopy();
  chapters.forEach((chapter, index) => {
    if (!chapter.pageStep) return;
    const heading = stepItem(chapter, stepMode)?.querySelector('.step-copy > h3');
    if (!heading) return;
    const row = document.createElement('div');
    row.className = 'lesson-video__step';
    row.innerHTML = `<button type="button" data-watch aria-label="${copy.watchStepLabel(chapter.pageStep, chapter.title)}">${copy.watchStep}</button>
    <button type="button" data-again hidden aria-label="${copy.replayStepLabel(chapter.pageStep)}">${copy.replayStep}</button>`;
    const again = row.querySelector<HTMLButtonElement>('[data-again]')!;
    row.querySelector('[data-watch]')!.addEventListener('click', () => {
      again.hidden = false;
      play(index, true);
    });
    again.addEventListener('click', () => play(index, true));
    heading.after(row);
  });
};
