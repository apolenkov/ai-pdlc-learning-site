import type { Hero } from '../../docs/pages/sdlc-development/guides/renderer/hero.ts';
import { renderLesson } from '../../docs/pages/sdlc-development/guides/renderer/lesson.ts';
import { isGuideId } from '../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { decodeHtmlEntities } from '../../docs/pages/sdlc-development/i18n/core.ts';
import { renderLessonCrumbs } from '../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import {
  withRouteLanguage,
  type RouteTextLocale,
} from '../../docs/pages/sdlc-development/route-strip/locale.ts';
import { ROUTE_RESERVE_SCRIPT } from '../../docs/pages/sdlc-development/route-strip/reserve.ts';
import { renderLessonStrip } from '../../docs/pages/sdlc-development/route-strip/strip.ts';
import type { GuideId } from '../learner-guide-types.ts';
import { escapeHtml } from '../site/navigation/site-navigation-contract.ts';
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
      `<p class="hero-summary">${hero.summary}</p>${rationale}${hero.actions}`,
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

/** The crumb line, the route strip and the script that makes room for it, as one block of a lesson page. */
const ROUTE_BLOCK =
  /<nav class="site-crumbs"[\s\S]*?<\/nav><nav class="course-route[\s\S]*?<\/nav><script>[^<]*<\/script>/u;
export const lessonRouteBlock = (html: string): string => ROUTE_BLOCK.exec(html)?.[0] ?? '';

const SITE_NAV = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u;

const renderRoute = (
  html: string,
  stage: string,
  locale: RouteTextLocale,
  dictionary: Readonly<Record<string, string>>,
): string => {
  const nav = SITE_NAV.exec(html)?.[0] ?? '';
  const home = /<a\b[^>]*data-global-home[^>]*\bhref="([^"]*)"[^>]*>([^<]*)<\/a>/u.exec(nav);
  if (!home) throw new Error(`Lesson ${stage} has no home link in its menu`);
  const course = bodyData(html, 'course');
  const title = decodeHtmlEntities(/<title>([^<]*)<\/title>/u.exec(html)?.[1] ?? '');
  return withRouteLanguage(
    { locale, dictionary },
    () =>
      renderLessonCrumbs(
        { stage, course, title },
        { label: decodeHtmlEntities(home[2]!).trim(), href: home[1]! },
        // The menu of a lesson either leads back to the catalog or its crumb line does.
        !nav.includes('data-catalog-return'),
      ) +
      renderLessonStrip(stage, course) +
      `<script>${ROUTE_RESERVE_SCRIPT}</script>`,
  );
};

/** Put the crumbs and the route strip under the menu of a lesson page in the given language, over the ones it has. */
export const placeLessonRoute = (
  html: string,
  locale: RouteTextLocale = 'ru',
  dictionary: Readonly<Record<string, string>> = {},
): string => {
  const stage = lessonIdOf(html);
  if (!stage) return html;
  return html
    .replace(ROUTE_BLOCK, '')
    .replace(SITE_NAV, (nav) => nav + renderRoute(html, stage, locale, dictionary));
};
