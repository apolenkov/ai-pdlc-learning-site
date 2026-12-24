import { resolve } from 'node:path';
import { createContext, runInContext } from 'node:vm';

import { isGuideId } from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import {
  renderLesson,
  renderLessonBody,
} from '../../../docs/pages/sdlc-development/guides/renderer/page/lesson.ts';
import { bundleBrowserScript } from '../../lib/bundle-browser-script.ts';
import { withoutTags } from '../../lib/html-text.ts';
import { escapeHtml } from '../../site/navigation/site-navigation-contract.ts';
import { readMetarepositoryGuide } from '../build-metarepository-guide.ts';
import { type LearnerGuides } from '../contract/learner-guide-contract.ts';
import { semanticCopy } from '../contract/learner-guide-contract-common.ts';
import { guideContent, readGuideScript } from '../guide-content.ts';

// These assertions inspect instructional meaning rather than prose line breaks.
// Command/document fixtures remain raw; build-protected-pages tests exercise the
// production contract against the unmodified browser data.
export const loadGuides = (): Promise<LearnerGuides> => {
  const guides = structuredClone(guideContent.stages);
  semanticCopy(guides);
  return Promise.resolve(guides);
};

export interface GuideFooter {
  nextHref: string;
  nextText: string;
  extraLinks: string[];
}

const GUIDES_SOURCE = 'docs/pages/sdlc-development/guides';

/** Everything a lesson is made of as text: the course data, the renderer and the script of the page. */
export const readGuideSource = async (): Promise<string> =>
  (
    await Promise.all(
      ['guide-stages.ts', 'renderer/page/lesson.ts', 'guide-data.ts'].map((name) =>
        bundleBrowserScript(process.cwd(), resolve(GUIDES_SOURCE, name)),
      ),
    )
  ).join('\n');

export interface GuideLanding {
  hash: string;
  scrolls: { id: string; block?: string }[];
}

/** Run the script of a guide page over stub elements: `containers` answer every query inside the lesson. */
export const runGuideScript = async (
  stageId: string,
  figureDom?: { containers: unknown[]; classes: Record<string, unknown> },
  landing?: GuideLanding,
): Promise<void> => {
  const main = {
    querySelectorAll: () => figureDom?.containers ?? [],
    addEventListener: () => undefined,
    classList: { add: () => undefined },
    dataset: {},
  };
  const target = (id: string) => ({
    closest: () => null,
    querySelector: () => null,
    scrollIntoView: (options?: { block?: string }) =>
      landing?.scrolls.push(options?.block === undefined ? { id } : { id, block: options.block }),
  });
  const element = () => ({
    setAttribute: () => undefined,
    addEventListener: () => undefined,
    append: () => undefined,
  });
  const document = {
    body: { dataset: { stage: stageId }, append: () => undefined },
    createElement: element,
    addEventListener: () => undefined,
    getElementById: (id: string) => {
      if (id === 'step-toc') return null;
      return id === 'guide-content' ? main : target(id);
    },
    querySelector: element,
    querySelectorAll: (): never[] => [],
  };
  runInContext(
    await readGuideScript(),
    createContext({ document, location: { hash: landing?.hash ?? '' }, ...figureDom?.classes }),
    { timeout: 1000 },
  );
};

const readFooter = (links: string, footer: GuideFooter): void => {
  for (const [link, attributes, text] of links.matchAll(/<a([^>]*)>([^<]*)<\/a>/gu)) {
    if (!attributes!.includes('id="next-stage"')) {
      footer.extraLinks.push(link);
      continue;
    }
    footer.nextHref = /href="([^"]*)"/u.exec(attributes!)?.[1] ?? '';
    footer.nextText = text!;
  }
};

/** The lesson as the course data gives it; the typography of commands has its own tests. */
export const renderGuide = async (
  stageId: string,
  mutateGuides?: (guides: LearnerGuides) => void,
  footer?: GuideFooter,
): Promise<string> => {
  if (stageId === 'metarepo')
    return readMetarepositoryGuide(
      new URL('../../../docs/pages/sdlc-development/guides/', import.meta.url).pathname,
    );
  if (!isGuideId(stageId)) throw new Error(`Unknown guide: ${stageId}`);
  const content = structuredClone(guideContent);
  mutateGuides?.(content.stages);
  const { hero, rationale, footerLinks } = renderLesson(content, stageId, '');
  if (footer) readFooter(footerLinks, footer);
  const header = `<header class="hero"><h1>${escapeHtml(hero.title)}</h1>${hero.actions}<p class="hero-summary">${hero.summary}</p>${rationale}<aside class="proof"><strong>${escapeHtml(hero.output)}</strong></aside></header>`;
  return (header + renderLessonBody(content, stageId, ''))
    .split(/(<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>)/giu)
    .map((part) => (/^<(?:pre|code)\b/iu.test(part) ? part : part.replace(/[\u00a0\u202f]/gu, ' ')))
    .join('');
};

export const renderedStepHtml = (html: string, number: number): string | null => {
  const start = html.search(
    new RegExp(
      `<li id="[a-z0-9-]+"><span class="step-number" aria-hidden="true">0?${number}</span>`,
      'u',
    ),
  );
  if (start < 0) return null;

  let depth = 0;
  for (const item of html.slice(start).matchAll(/<\/?li\b[^>]*>/gu)) {
    depth += item[0].startsWith('</') ? -1 : 1;
    if (depth === 0) {
      const end = start + (item.index ?? 0) + item[0].length;
      return html.slice(start, end);
    }
  }
  return null;
};

export interface RenderedDisclosure {
  html: string;
}

export const directDisclosureElements = (html: string): RenderedDisclosure[] => {
  const disclosures: RenderedDisclosure[] = [];
  const tags = [...html.matchAll(/<details\b[^>]*>|<\/details>/gu)];
  let depth = 0;
  let start = -1;
  for (const tag of tags) {
    if (tag[0].startsWith('</')) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const end = (tag.index ?? 0) + tag[0].length;
        disclosures.push({ html: html.slice(start, end) });
        start = -1;
      }
      continue;
    }
    if (depth === 0) start = tag.index ?? -1;
    depth += 1;
  }
  return disclosures;
};

/** Sections under the single closed supplement, excluding any nested content sections. */
export const supplementSections = (step: string): RenderedDisclosure[] => {
  const group = directDisclosureElements(step).find(({ html }) =>
    html.startsWith('<details class="step-additional"><summary>Дополнительно</summary>'),
  );
  const html = group?.html ?? '';
  const sections: RenderedDisclosure[] = [];
  let depth = 0;
  let start = 0;
  for (const tag of html.matchAll(/<section\b[^>]*>|<\/section>/gu)) {
    if (tag[0] === '</section>') {
      if (--depth === 0) sections.push({ html: html.slice(start, tag.index + tag[0].length) });
    } else if (depth++ === 0) start = tag.index;
  }
  return sections;
};

export const disclosureText = (html: string): string =>
  withoutTags(html, ' ')
    .replace(/\s+\(в новой вкладке\)/giu, '')
    .replace(/\s+↗/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();

export const disclosureSummary = (html: string): string => {
  const summary = /<summary\b[^>]*>([\s\S]*?)<\/summary>/u.exec(html)?.[1] ?? '';
  return disclosureText(summary);
};

export const GUIDE_IDS = ['1', '2', '3', '3-star'] as const;

// Both action variants may contain nested divs. Find the end of the last complete variant.
const instructionsEnd = (block: string): number => {
  let depth = 0;
  let end = -1;
  let primary = false;
  for (const tag of block.matchAll(/<div\b[^>]*>|<\/div>/gu)) {
    const instruction = /^<div class="step-instructions(?:[" ])/u.test(tag[0]);
    primary ||= instruction;
    if (tag[0] === '</div>') {
      if (depth && --depth === 0) end = tag.index + tag[0].length;
    } else if (depth || instruction || tag[0].startsWith('<div class="mode-b"')) {
      depth++;
    }
  }
  return primary && depth === 0 ? end : -1;
};

/* Step evidence: the first capture is an open lead figure after the actions and before the result; any further
   captures sit in one initially closed <details class="step-screenshots">. All load lazily. */
export const leadThenClosedLazyScreenshots = (block: string, count = 1): boolean => {
  const resultAt = block.indexOf('<p class="step-result">');
  const resultEnd = resultAt < 0 ? -1 : block.indexOf('</p>', resultAt);
  const lead = block.search(/<figure class="step-reference[^"]*\bstep-reference--lead\b/u);
  const groups = supplementSections(block).filter(({ html }) =>
    html.startsWith('<section class="step-screenshots"><h4>Ещё снимки шага</h4>'),
  );
  // The captures illustrate the actions, so they come right after them and before the result.
  const end = instructionsEnd(block);
  if (end < 0 || lead < end || lead >= resultAt || resultEnd < 0) return false;
  if (groups.length !== (count > 1 ? 1 : 0)) return false;
  const body = groups[0]?.html ?? '';
  if (body && block.indexOf(body) <= resultEnd) return false;
  const images = [...block.matchAll(/<img\b[^>]*>/gu)];
  return (
    images.length === count &&
    images.every((img) => /\bloading="lazy"/u.test(img[0])) &&
    [...body.matchAll(/<img\b/gu)].length === count - 1
  );
};
