import assert from 'node:assert/strict';

import names from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  routeLabel,
  type RouteStep,
} from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import {
  nextTargets,
  type PathTarget,
} from '../../../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS, STEPS_INTENT } from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { escapeHtml } from '../../../site/navigation/site-navigation-contract.ts';

/** The next step inside a sentence: a language may write "step" there with a small letter. */
const followingLabel = (target: PathTarget): string => {
  if (target.label) return target.label;
  const step = target.step;
  if (!step) return target.href;
  return step.number && !step.course ? `Step ${step.number} · ${step.title}` : routeLabel(step);
};

interface OverlayLabelInput {
  current: RouteStep | undefined;
  host: RouteStep | undefined;
  onIntentPage: boolean;
  /** The extra film of the page; a host exists only while the extra does. */
  extra: (typeof names.extras)[number] | undefined;
}

const overlayLabel = ({ current, host, onIntentPage, extra }: OverlayLabelInput): string => {
  if (host && extra) return `Preparation extra · ${host.title} · ${extra.title}`;
  if (current) return routeLabel(current);
  return onIntentPage ? 'Video: Intent and plan course' : 'Video: course map';
};

const stageMap = (target: PathTarget | undefined): boolean =>
  target !== undefined && target.step === undefined && target.href.includes('#sdlc');

/** Where the film points at its end: the next step of the route, or its one entry for a film without a page step. */
const routeTargets = (
  current: RouteStep | undefined,
  page: string,
  intentPage: string,
): readonly PathTarget[] => {
  if (current) return nextTargets(current.course === 'intent' ? STEPS_INTENT : STEPS, current.id);
  const entry =
    page === intentPage ? STEPS_INTENT.find((step) => step.course === 'intent') : STEPS[0];
  return entry ? [{ href: entry.href, step: entry }] : [];
};

const routeEnding = (next: readonly PathTarget[]): string => {
  const first = next[0];
  if (next.length === 1 && stageMap(first) && first) {
    return `End of course · <a href="${escapeHtml(first.href)}">${escapeHtml(followingLabel(first))}</a>`;
  }
  if (next.length) {
    const links = next
      .map(
        (target) =>
          `<a href="${escapeHtml(target.href)}">${escapeHtml(followingLabel(target))}</a>`,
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
  const hasRoute = current !== undefined || page === 'guides/index.html' || page === intentPage;
  assert.ok(hasRoute, `No video route for ${page}`);
  // The extra belongs to preparation and has no course number.
  const extra = names.extras.find((entry) => entry.id === id);
  const host = extra
    ? (STEPS.find((step) => step.id === extra.after) ??
      STEPS_INTENT.find((step) => step.id === extra.after))
    : undefined;
  const label = escapeHtml(
    overlayLabel({ current, host, onIntentPage: page === intentPage, extra }),
  );
  return `<template id="guide-video-overlay${id ? `-${id}` : ''}">
    <div class="lesson-video__corner" aria-hidden="true" hidden>${label}</div>
    <div class="lesson-video__ending" hidden>${routeEnding(routeTargets(current, page, intentPage))}</div>
  </template>`;
};
