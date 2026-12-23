import assert from 'node:assert/strict';
import names from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  routeLabel,
  type RouteStep,
} from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  nextTargets,
  type PathTarget,
} from '../../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS, STEPS_INTENT } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { escapeHtml } from '../../site/navigation/site-navigation-contract.ts';

/** The next step inside a sentence: a language may write "step" there with a small letter. */
const followingLabel = (target: PathTarget): string => {
  if (target.label) return target.label;
  const step = target.step;
  if (!step) return target.href;
  return step.number && !step.course ? `Step ${step.number} · ${step.title}` : routeLabel(step);
};

const overlayLabel = (
  current: RouteStep | undefined,
  host: RouteStep | undefined,
  onIntentPage: boolean,
  extraTitle: string | undefined,
): string => {
  if (host) return `Preparation extra · ${host.title} · ${extraTitle}`;
  if (current) return routeLabel(current);
  return onIntentPage ? 'Video: Intent and plan course' : 'Video: course map';
};

const optionalMark = (target: PathTarget): string =>
  target.optional === true ? ' (optional)' : '';

const courseMap = (target: PathTarget | undefined): boolean =>
  target !== undefined && target.step === undefined && target.href.includes('#course-map');

const routeEnding = (next: readonly PathTarget[]): string => {
  const first = next[0];
  if (next.length === 1 && courseMap(first) && first) {
    return `End of course · <a href="${escapeHtml(first.href)}">${escapeHtml(followingLabel(first))}</a>`;
  }
  if (next.length) {
    const links = next
      .map(
        (target) =>
          `<a href="${escapeHtml(target.href)}">${escapeHtml(followingLabel(target))}${optionalMark(target)}</a>`,
      )
      .join(' or ');
    return `Next — ${links}`;
  }
  return 'End of course';
};

/** The player's labels and destinations follow the same route as the menu, including branches. */
export const guideVideoOverlay = (page: string, id = ''): string => {
  const current =
    STEPS.find((step) => `guides/${step.href}` === page) ??
    STEPS_INTENT.find((step) => `guides/${step.href}` === page);
  /** The intent course page hosts the overview film, like the course map page hosts its own film. */
  const intentPage = `guides/${names.courses.intent.page}`;
  assert.ok(
    current || page === 'guides/index.html' || page === intentPage,
    `No video route for ${page}`,
  );
  const firstIntentStep = STEPS_INTENT.find((step) => step.course === 'intent');
  const targets: readonly PathTarget[] = current
    ? nextTargets(current.course === 'intent' ? STEPS_INTENT : STEPS, current.id)
    : page === intentPage
      ? firstIntentStep
        ? [{ href: firstIntentStep.href, step: firstIntentStep }]
        : []
      : STEPS[0]
        ? [{ href: STEPS[0].href, step: STEPS[0] }]
        : [];
  // The extra belongs to preparation and has no course number.
  const extra = names.extras.find((entry) => entry.id === id);
  const host = extra
    ? (STEPS.find((step) => step.id === extra.after) ??
      STEPS_INTENT.find((step) => step.id === extra.after))
    : undefined;
  const label = escapeHtml(overlayLabel(current, host, page === intentPage, extra?.title));
  return `<template id="guide-video-overlay${id ? `-${id}` : ''}">
    <div class="lesson-video__corner" aria-hidden="true" hidden>${label}</div>
    <div class="lesson-video__ending" hidden>${routeEnding(targets)}</div>
  </template>`;
};
