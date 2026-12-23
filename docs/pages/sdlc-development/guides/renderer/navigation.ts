import type { GuideId, LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { nextTargets, previousStep, type PathTarget } from '../../route-strip/path.ts';
import { STEPS, STEPS_INTENT } from '../../route-strip/steps.ts';
import { guideInfo, routeLabel } from './common.ts';
import { escapeAttribute } from './html-text.ts';

const stepsOf = (id: GuideId) => (id.startsWith('i') ? STEPS_INTENT : STEPS);

const targetLabel = (target: PathTarget): string => {
  if (target.label) return target.label;
  const step = target.step;
  if (!step) return target.href;
  const title = guideInfo(step.id).title;
  return routeLabel(
    {
      number: step.number,
      group: step.group,
      title,
      ...(step.course === undefined ? {} : { course: step.course }),
    },
    true,
  );
};

/** Links of the lesson footer after «back to the route»: the previous step and the way on. */
export const renderFooterLinks = (id: GuideId, stage?: LearnerGuide): string => {
  void stage; // the route path owns transitions; the renderer still passes its stage
  const steps = stepsOf(id);
  const previous = previousStep(steps, id);
  const previousLink = previous
    ? `<a class="footer-nav__prev" id="prev-stage" rel="prev" href="${escapeAttribute(previous.href)}">← ${escapeAttribute(routeLabel(previous, true))}</a>`
    : '';
  const next = nextTargets(steps, id)
    .map(
      (target, index) =>
        `<a${index === 0 ? ' id="next-stage"' : ''} href="${escapeAttribute(target.href)}">${escapeAttribute(`${targetLabel(target)} →`)}</a>`,
    )
    .join('');
  return previousLink + next;
};
