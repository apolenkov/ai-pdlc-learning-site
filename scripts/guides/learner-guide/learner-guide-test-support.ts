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

/** The lesson body root that answers every query inside the lesson. */
const stubLessonMain = (containers: unknown[]) => ({
  querySelectorAll: () => containers,
  addEventListener: () => undefined,
  classList: { add: () => undefined },
  dataset: {},
});

/** A scroll target that records every scrollIntoView call into the landing log. */
const stubScrollTarget = (id: string, scrolls: GuideLanding['scrolls'] | undefined) => ({
  closest: () => null,
  querySelector: () => null,
  scrollIntoView: (options?: { block?: string }) =>
    scrolls?.push(options?.block === undefined ? { id } : { id, block: options.block }),
});

const stubElement = () => ({
  setAttribute: () => undefined,
  addEventListener: () => undefined,
  append: () => undefined,
});

/** Run the script of a guide page over stub elements: `containers` answer every query inside the lesson. */
export const runGuideScript = async (
  stageId: string,
  figureDom?: { containers: unknown[]; classes: Record<string, unknown> },
  landing?: GuideLanding,
): Promise<void> => {
  const main = stubLessonMain(figureDom?.containers ?? []);
  const document = {
    body: { dataset: { stage: stageId }, append: () => undefined },
    createElement: stubElement,
    addEventListener: () => undefined,
    getElementById: (id: string) => {
      if (id === 'step-toc') return null;
      return id === 'guide-content' ? main : stubScrollTarget(id, landing?.scrolls);
    },
    querySelector: stubElement,
    querySelectorAll: (): never[] => [],
  };
  runInContext(
    await readGuideScript(),
    createContext({ document, location: { hash: landing?.hash ?? '' }, ...figureDom?.classes }),
    { timeout: 1000 },
  );
};

const readFooter = (
  links: string,
  footer: GuideFooter,
): { nextHref: string; nextText: string } | null => {
  let next: { nextHref: string; nextText: string } | null = null;
  for (const [link = '', attributes = '', text = ''] of links.matchAll(
    /<a([^>]*)>([^<]*)<\/a>/gu,
  )) {
    if (attributes.includes('id="next-stage"')) {
      next = { nextHref: /href="([^"]*)"/u.exec(attributes)?.[1] ?? '', nextText: text };
    } else {
      footer.extraLinks.push(link);
    }
  }
  return next;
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
  if (footer) {
    const next = readFooter(footerLinks, footer);
    if (next) Object.assign(footer, next);
  }
  const header = `<header class="hero"><h1>${escapeHtml(hero.title)}</h1>${hero.actions}<p class="hero-summary">${hero.summary}</p>${rationale}<aside class="proof"><strong>${escapeHtml(hero.output)}</strong></aside></header>`;
  return (header + renderLessonBody(content, stageId, ''))
    .split(/(<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>)/giu)
    .map((part) => (/^<(?:pre|code)\b/iu.test(part) ? part : part.replace(/[\u00a0\u202f]/gu, ' ')))
    .join('');
};

/** The end of the first balanced block: the index after the closing tag that returns depth to zero. */
const balancedEnd = (text: string, pattern: RegExp): number | null => {
  let depth = 0;
  for (const item of text.matchAll(pattern)) {
    depth += item[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return item.index + item[0].length;
  }
  return null;
};

export const renderedStepHtml = (html: string, number: number): string | null => {
  const start = html.search(
    new RegExp(
      `<li id="[a-z0-9-]+"><span class="step-number" aria-hidden="true">0?${number}</span>`,
      'u',
    ),
  );
  if (start < 0) return null;
  const end = balancedEnd(html.slice(start), /<\/?li\b[^>]*>/gu);
  return end === null ? null : html.slice(start, start + end);
};

export interface RenderedDisclosure {
  html: string;
}

/** Walks balanced open/close tag pairs and reports every top-level block as [start, end). */
const topRanges = (html: string, pattern: RegExp): { start: number; end: number }[] => {
  const ranges: { start: number; end: number }[] = [];
  let depth = 0;
  let start = -1;
  const visit = (tag: RegExpMatchArray): void => {
    const closing = tag[0].startsWith('</');
    const beginsHere = !closing && depth === 0;
    const completesHere = closing && depth === 1 && start >= 0;
    depth += closing ? -1 : 1;
    if (beginsHere) start = tag.index ?? 0;
    if (completesHere) {
      ranges.push({ start, end: (tag.index ?? 0) + tag[0].length });
      start = -1;
    }
  };
  for (const tag of html.matchAll(pattern)) visit(tag);
  return ranges;
};

export const directDisclosureElements = (html: string): RenderedDisclosure[] =>
  topRanges(html, /<details\b[^>]*>|<\/details>/gu).map(({ start, end }) => ({
    html: html.slice(start, end),
  }));

/** Sections under the single closed supplement, excluding any nested content sections. */
export const supplementSections = (step: string): RenderedDisclosure[] => {
  const group = directDisclosureElements(step).find(({ html }) =>
    html.startsWith('<details class="step-additional"><summary>Дополнительно</summary>'),
  );
  const groupHtml = group?.html ?? '';
  return topRanges(groupHtml, /<section\b[^>]*>|<\/section>/gu).map(({ start, end }) => ({
    html: groupHtml.slice(start, end),
  }));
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
const INSTRUCTION_OPEN = /^<div class="step-instructions(?:[" ])/u;

/** An opening div starts counting only inside the instructions or a mode-B variant, or while already counting. */
const countsOpening = (depth: number, tag: string): boolean =>
  Boolean(depth) || INSTRUCTION_OPEN.test(tag) || tag.startsWith('<div class="mode-b"');

const instructionsEnd = (block: string): number => {
  let depth = 0;
  let end = -1;
  let primary = false;
  const visit = (tag: RegExpMatchArray): void => {
    const closing = tag[0] === '</div>';
    primary ||= INSTRUCTION_OPEN.test(tag[0]);
    const grow = !closing && countsOpening(depth, tag[0]);
    const shrink = closing && depth > 0;
    if (closing && depth === 1) end = (tag.index ?? 0) + tag[0].length;
    depth += Number(grow) - Number(shrink);
  };
  for (const tag of block.matchAll(/<div\b[^>]*>|<\/div>/gu)) visit(tag);
  return primary && depth === 0 ? end : -1;
};

/* Step evidence: the first capture is an open lead figure after the actions and before the result; any further
   captures sit in one initially closed <details class="step-screenshots">. All load lazily. */
const resultPosition = (block: string): { at: number; end: number } => {
  const at = block.indexOf('<p class="step-result">');
  return { at, end: at < 0 ? -1 : block.indexOf('</p>', at) };
};

/** The captures illustrate the actions, so they come right after them and before the result. */
const capturesBetweenActionsAndResult = (
  block: string,
  lead: number,
  actionsEnd: number,
): boolean => {
  const { at, end } = resultPosition(block);
  return actionsEnd >= 0 && lead >= actionsEnd && lead < at && end >= 0;
};

const oneExtraGroupPerCount = (groups: number, count: number): boolean =>
  groups === (count > 1 ? 1 : 0);

const groupSitsAfterResult = (block: string, body: string): boolean =>
  body === '' || block.indexOf(body) > resultPosition(block).end;

const lazyImages = (block: string, body: string, count: number): boolean => {
  const images = [...block.matchAll(/<img\b[^>]*>/gu)];
  return (
    images.length === count &&
    images.every((img) => /\bloading="lazy"/u.test(img[0])) &&
    [...body.matchAll(/<img\b/gu)].length === count - 1
  );
};

export const leadThenClosedLazyScreenshots = (block: string, count = 1): boolean => {
  const lead = block.search(/<figure class="step-reference[^"]*\bstep-reference--lead\b/u);
  const groups = supplementSections(block).filter(({ html }) =>
    html.startsWith('<section class="step-screenshots"><h4>Ещё снимки шага</h4>'),
  );
  const body = groups[0]?.html ?? '';
  return (
    capturesBetweenActionsAndResult(block, lead, instructionsEnd(block)) &&
    oneExtraGroupPerCount(groups.length, count) &&
    groupSitsAfterResult(block, body) &&
    lazyImages(block, body, count)
  );
};
