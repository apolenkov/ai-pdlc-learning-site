import type { GuideContent, GuideId } from '../../../../../../scripts/learner-guide-types.ts';
import { guideInfo } from '../common.ts';
import { markGuideResourceLinks } from '../resources.ts';
import { addTerminalCopyButtons } from '../text/copy-buttons.ts';
import { keepFlagsTogether, tightenCodePunctuation } from '../text/inline-code.ts';
import { renderGuideBody } from './body.ts';
import { type Hero, renderHero } from './hero.ts';
import { renderFooterLinks } from './navigation.ts';

/** Everything of a lesson that comes from the course data. The build puts it into the page; no browser API is used. */
export interface Lesson {
  hero: Hero;
  /** Why the lesson matters, for the lessons that say it in the header. */
  rationale: string;
  body: string;
  footerLinks: string;
}

const RATIONALE_IN_HERO: ReadonlySet<GuideId> = new Set(['3-star', '4-team', '4-new', '4-legacy']);

/** The lesson body as the course data says it, before the typography of commands. */
export const renderLessonBody = (content: GuideContent, id: GuideId, supplement: string): string =>
  markGuideResourceLinks(
    renderGuideBody(content, id, { supplement, rationaleInHero: RATIONALE_IN_HERO.has(id) }),
  );

export const renderLesson = (content: GuideContent, id: GuideId, supplement: string): Lesson => {
  const stage = content.stages[id];
  const body = renderLessonBody(content, id, supplement);
  return {
    hero: renderHero(id, { ...stage, output: guideInfo(id).gain }),
    rationale:
      RATIONALE_IN_HERO.has(id) && stage.rationale
        ? markGuideResourceLinks(`<div id="course-why">${stage.rationale}</div>`)
        : '',
    body: tightenCodePunctuation(keepFlagsTogether(addTerminalCopyButtons(body))),
    footerLinks: renderFooterLinks(id),
  };
};
