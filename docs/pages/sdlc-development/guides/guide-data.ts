// Behaviour of a guide page. The build has already put the whole lesson into the HTML
// (renderer/page/lesson.ts); this script only makes figures, copy buttons and folds respond.
import { mountPlace } from '../route-strip/place.ts';
import { mountLinkedFolds } from './guide-hash.ts';
import { enhanceFigures } from './renderer/figures/figures.ts';
import { mountScreenshotDialog } from './renderer/figures/screenshot-dialog.ts';
import { mountModeSwitches } from './renderer/page/mode-switch.ts';
import { mountTocCurrent } from './renderer/page/toc-current.ts';
import { mountCopyButtons } from './renderer/text/copy-buttons.ts';
import { breakNames } from './renderer/text/name-breaks.ts';

const MARKS_NOTE = 'Progress is kept only in this browser.';

/** The same short line as on the maps: progress stays in this browser. */
const mountMarksNote = (): void => {
  const list = document
    .getElementById('lesson-check')
    ?.closest('section')
    ?.querySelector('ul.check');
  const section = list?.closest('section');
  if (!list || !section || section.querySelector('.check__marks')) return;
  const note = document.createElement('p');
  note.className = 'check__marks';
  note.textContent = MARKS_NOTE;
  list.after(note);
};

(() => {
  mountCopyButtons();
  mountTocCurrent(document);
  mountPlace(document);
  mountMarksNote();
  const stage = document.body.dataset.stage;
  const main = document.getElementById('guide-content');
  if (!stage || stage === 'metarepo' || !main) return;
  enhanceFigures(main);
  breakNames(document.querySelectorAll<HTMLElement>('code'));
  mountModeSwitches(main, stage);
  mountScreenshotDialog(main);
  mountLinkedFolds(document);
})();
