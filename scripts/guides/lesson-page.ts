import type { Hero } from '../../docs/pages/sdlc-development/guides/renderer/hero.ts';
import { renderLesson } from '../../docs/pages/sdlc-development/guides/renderer/lesson.ts';
import { isGuideId } from '../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { decodeHtmlEntities } from '../../docs/pages/sdlc-development/i18n/core.ts';
import { renderLessonCrumbs } from '../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import { renderLessonStrip } from '../../docs/pages/sdlc-development/route-strip/strip.ts';
import type { GuideId } from '../learner-guide-types.ts';
import { escapeHtml, placeOfNavigation } from '../site/navigation/site-navigation-contract.ts';
import { stageLinkOf } from '../site/navigation/stages-menu.ts';
import { guideContent } from './guide-content.ts';

const bodyTag = (html: string): string => /<body\b[^>]*>/u.exec(html)?.[0] ?? '';
const bodyData = (html: string, name: string): string | undefined =>
  new RegExp(`\\sdata-${name}="([^"]*)"`, 'u').exec(bodyTag(html))?.[1];

/** The guide a page shows through the common renderer; the metarepository page and the maps have none. */
export const lessonIdOf = (html: string): GuideId | null => {
  const stage = bodyData(html, 'stage');
  return stage !== undefined && isGuideId(stage) && Object.hasOwn(guideContent.stages, stage)
    ? stage
    : null;
};

/** Replace a part every lesson shell must have: a silent miss would publish an empty lesson. */
const fill = (html: string, part: RegExp, text: string): string => {
  if (!part.test(html)) throw new Error(`Lesson shell has no ${part.source}`);
  return html.replace(part, () => text);
};

const SUPPLEMENT = /<template id="guide-supplement">([\s\S]*?)<\/template>/u;

/** The observable result of the lesson; the marker switches a long one to body text (guide.css). */
export const resultMarkup = ({ output, longOutput }: Pick<Hero, 'output' | 'longOutput'>): string =>
  `<strong${longOutput ? ' data-output="long"' : ''}>${escapeHtml(output)}</strong>`;

/** Put the whole lesson into its page shell, so the page reads without scripts. */
export const fillLessonPage = (shell: string): string => {
  const id = lessonIdOf(shell);
  if (!id) return shell;
  const supplement = SUPPLEMENT.exec(shell)?.[1] ?? '';
  const { hero, rationale, body, footerLinks } = renderLesson(guideContent, id, supplement);
  const parts: [RegExp, string][] = [
    [/<title>[^<]*<\/title>/u, `<title>${escapeHtml(hero.title)} · AI PDLC Learning</title>`],
    [/<h1>[^<]*<\/h1>/u, `<h1>${escapeHtml(hero.title)}</h1>`],
    [
      /<p class="hero-summary"><\/p>/u,
      // The buttons come first, where guide.css shows them: Tab follows what the reader sees.
      `${hero.actions}<p class="hero-summary">${hero.summary}</p>${rationale}`,
    ],
    [/<strong><\/strong>(?=<\/aside>)/u, resultMarkup(hero)],
    [
      /<main class="grid" id="guide-content" tabindex="-1"><\/main>/u,
      `<main class="grid" id="guide-content" tabindex="-1">${body}</main>`,
    ],
    [/<a id="next-stage"[^>]*>[^<]*<\/a>/u, footerLinks],
  ];
  return parts.reduce(
    (html, [part, text]) => fill(html, part, text),
    shell.replace(SUPPLEMENT, ''),
  );
};

/** The route strip and the crumb line, as one block of a lesson page. */
const ROUTE_BLOCK =
  /<nav class="course-route[\s\S]*?<\/nav><nav class="site-crumbs"[\s\S]*?<\/nav>/u;
export const lessonRouteBlock = (html: string): string => ROUTE_BLOCK.exec(html)?.[0] ?? '';

const SITE_NAV = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u;

const renderRoute = (html: string, stage: string): string => {
  const nav = SITE_NAV.exec(html)?.[0] ?? '';
  const home = /<a\b[^>]*data-global-home[^>]*\bhref="([^"]*)"[^>]*>([^<]*)<\/a>/u.exec(nav);
  if (!home) throw new Error(`Lesson ${stage} has no home link in its menu`);
  const place = placeOfNavigation(nav);
  if (place === undefined || place === 'help')
    throw new Error(`Lesson ${stage} has no stage in its menu`);
  const strip = renderLessonStrip(stage, bodyData(html, 'course'));
  const crumbs = renderLessonCrumbs(
    { step: stage, stage: stageLinkOf(nav, place), inside: place.mark === 'location' },
    { label: decodeHtmlEntities(home[2] ?? '').trim(), href: home[1] ?? '' },
  );
  return (
    (html.includes('id="step-toc"')
      ? strip
      : strip.replace(/<button\b[^>]*class="[^"]*course-route__toc[^"]*"[\s\S]*?<\/button>/u, '')) +
    crumbs
  );
};

/** Put the crumbs and the route strip under the menu of a lesson page, over the ones it has. */
export const placeLessonRoute = (html: string): string => {
  const stage = lessonIdOf(html);
  if (!stage) return html;
  return html.replace(ROUTE_BLOCK, '').replace(SITE_NAV, (nav) => nav + renderRoute(html, stage));
};
