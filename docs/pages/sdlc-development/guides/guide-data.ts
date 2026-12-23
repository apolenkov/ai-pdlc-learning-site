// Behaviour of a guide page. The build has already put the whole lesson into the HTML
// (renderer/lesson.ts); this script only makes figures, copy buttons and folds respond.
import { enhanceFigures } from './renderer/figures.ts';
import { mountModeSwitches } from './renderer/mode-switch.ts';
import { mountScreenshotDialog } from './renderer/screenshot-dialog.ts';
import { mountCopyButtons } from './renderer/copy-buttons.ts';
import { hashAnchorId } from './guide-hash.ts';
import { mountTocCurrent } from './renderer/toc-current.ts';
import { mountPlace } from '../route-strip/place.ts';

/** Open every fold around the link target, and the folded preparation card when it is the target. */
const openFolds = (target: Element): void => {
  target.querySelector(':scope > .prep-panel')?.setAttribute('open', '');
  let fold = target.closest('details');
  while (fold) {
    fold.open = true;
    fold = fold.parentElement?.closest('details') ?? null;
  }
};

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
  mountModeSwitches(main, stage);
  mountScreenshotDialog(main);
  // The course map opens a page straight on a step anchor (#step-05, #step-06): the target may sit
  // in a closed fold, so the landing scroll happens here, after the folds around it are open.
  const hashId = hashAnchorId(location.hash);
  const target = hashId ? document.getElementById(hashId) : null;
  if (target) openFolds(target);
  // A click on the same link again changes no hash, so the fold opens on the click itself.
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    const linked = link && document.getElementById(hashAnchorId(link.hash));
    if (linked) openFolds(linked);
  });
  target?.scrollIntoView({ block: 'start' });
})();
