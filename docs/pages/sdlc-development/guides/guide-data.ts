// Behaviour of a guide page. The build has already put the whole lesson into the HTML
// (renderer/lesson.ts); this script only makes figures, copy buttons and folds respond.
import { enhanceFigures } from './renderer/figures.ts';
import { mountModeSwitches } from './renderer/mode-switch.ts';
import { mountScreenshotDialog } from './renderer/screenshot-dialog.ts';
import { mountCopyButtons } from './renderer/copy-buttons.ts';
import { breakNames } from './renderer/name-breaks.ts';
import { mountLinkedFolds } from './guide-hash.ts';
import { mountTocCurrent } from './renderer/toc-current.ts';
import { mountPlace } from '../route-strip/place.ts';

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
  breakNames(document.querySelectorAll<HTMLElement>('#guide-content code'));
  mountModeSwitches(main, stage);
  mountScreenshotDialog(main);
  mountLinkedFolds(document);
})();
