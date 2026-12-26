// Quiet motion for the course site (Motion, vanilla API). Everything here is decoration:
// no content is ever hidden, and with reduced motion nothing moves.
import { inView } from 'motion';
import { animate } from 'motion/mini';

import { mountContinue } from './route-strip/continue.ts';
import { mountCrumbs } from './route-strip/crumbs.ts';
import { mountMapMarks } from './route-strip/progress/map-marks.ts';
import { trackReading } from './route-strip/progress/reading-time.ts';
import { enhanceSelfCheck } from './route-strip/selfcheck.ts';
import { mountStrip } from './route-strip/strip.ts';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

// Soft appearance of steps and cards. Only blocks below the fold are prepared, and only here,
// so without this script (or if it fails) everything stays visible.
const REVEAL = '.step-list > li, .course-map__step';
const DATA_MOTION = 'data-motion';
const REVEAL_DURATION = 0.55;

/** One hidden block: when it scrolls into view it rises into place, then the attribute goes off. */
const revealInView = (node: HTMLElement, show: (node: HTMLElement) => void): void => {
  inView(
    node,
    () => {
      if (node.getAttribute(DATA_MOTION) !== 'pre') return;
      node.setAttribute(DATA_MOTION, 'in');
      const done = (): void => {
        show(node);
      };
      animate(
        node,
        { transform: ['translateY(8px)', 'translateY(0px)'] },
        { duration: REVEAL_DURATION, ease: 'easeOut' },
      ).finished.then(done, done);
    },
    { margin: '0px 0px -8% 0px' },
  );
};

const reveal = (): void => {
  const below = [...document.querySelectorAll<HTMLElement>(REVEAL)].filter(
    (node) => node.getBoundingClientRect().top > innerHeight,
  );
  const show = (node: HTMLElement): void => {
    node.removeAttribute(DATA_MOTION);
  };
  try {
    below.forEach((node) => {
      node.setAttribute(DATA_MOTION, 'pre');
    });
    addEventListener('beforeprint', () => {
      below.forEach(show);
    });
    below.forEach((node) => {
      revealInView(node, show);
    });
  } catch {
    below.forEach(show);
  }
};

mountStrip(document);
mountMapMarks(document);
mountCrumbs(document);
mountContinue(document);
const stage = document.body.dataset.stage;
if (stage) {
  enhanceSelfCheck(document, stage);
  trackReading(document, stage);
}

if (root.hasAttribute('data-atmos') && !root.hasAttribute('data-no-motion')) {
  if (!reduced) {
    reveal();
  }
}
