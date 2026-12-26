import type { GuideId, LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { minutes, routeState } from '../../../route-strip/model.ts';
import { STEPS, STEPS_INTENT } from '../../../route-strip/steps.ts';
import { escapeHtml, stepAnchor } from '../common.ts';
import {
  renderAdvanced,
  renderExamples,
  renderModel,
  renderPlatformActions,
  renderTrouble,
} from '../figures/examples.ts';
import { renderMockup } from '../figures/mockups.ts';
import { renderEvidence } from '../figures/screenshots.ts';
import { renderLevels } from '../levels/levels.ts';

const renderWhy = (why: string | undefined): string => {
  if (!why) return '';
  const [lead = '', ...more] = why.split('<br><br>');
  const paragraphs = more.map((part) => `<div>${part}</div>`).join('');
  return `<div class="step-why"><strong>Why:</strong> ${lead}</div>${paragraphs ? `<div class="step-why-more">${paragraphs}</div>` : ''}`;
};

// Authored extra blocks may contain their own disclosures. Only the outer summary becomes a heading.
const RENAME_RE = /<details\b[^>]*>|<\/details>|<summary\b[^>]*>|<\/summary>/gu;

/** Outer opening `<details>` opens a `<section>`; its summary becomes an `<h4>`; depth tracks nesting. */
const rewriteTag = (tag: string, depth: number): { tag: string; depth: number } => {
  if (tag.startsWith('<details')) return { tag: openTag(depth, tag), depth: depth + 1 };
  if (tag === '</details>') return { tag: depth === 1 ? '</section>' : tag, depth: depth - 1 };
  return { tag: depth === 1 ? tag.replace('summary', 'h4') : tag, depth };
};
const openTag = (depth: number, tag: string): string =>
  depth === 0 ? tag.replace('details', 'section') : tag;

const additionalSections = (html: string): string => {
  let depth = 0;
  return html.replace(RENAME_RE, (tag) => {
    const next = rewriteTag(tag, depth);
    depth = next.depth;
    return next.tag;
  });
};

const extra = (action: string) => action.trimStart().startsWith('<details');
const renderActions = (item: LearnerStep, separateVariants: boolean): string => {
  const actions = item.actions.filter((action) => !extra(action));
  const css = separateVariants ? 'step-actions step-actions--mode-a' : 'step-actions';
  const headings = { 1: '', ...item.actionHeadings };
  const starts = Object.keys(headings).map(Number);
  return starts
    .map((start, index) => {
      const end = starts[index + 1] ?? actions.length + 1;
      const content = actions
        .slice(start - 1, end - 1)
        .map((action) => `<li>${action}</li>`)
        .join('');
      const title = item.actionHeadings?.[start];
      const heading = title ? `<h4>${escapeHtml(title)}</h4>` : '';
      return `${heading}<ol class="${css}"${start === 1 ? '' : ` start="${start}"`}>${content}</ol>`;
    })
    .join('');
};

/** The heading an author writes when a second way to do a step has its own title. */
const VARIANT_B = '<h4>Option B';

const renderVariantB = ({ entryMode, variantB }: LearnerStep): string => {
  if (!variantB) return '';
  const label =
    entryMode && !variantB.trimStart().replaceAll('\u00a0', ' ').startsWith(VARIANT_B)
      ? '<p class="step-variant-tag">Option B</p>'
      : '';
  return `<div class="mode-b" data-mode-b>${label}${variantB}</div>`;
};

/** A figure without a viewport of its own gets one, so a wide drawing scrolls inside the page. */
const renderFigure = ({ figure }: LearnerStep): string =>
  figure?.html.replace(
    /^(<figure\b[^>]*>)\s*(<svg\b[\s\S]*?<\/svg>)/u,
    '$1<div class="course-figure__viewport" role="group" tabindex="0" aria-label="Diagram scrolls horizontally in a narrow window">$2</div>',
  ) ?? '';

/** One step link, plus a Markdown download for example pages; Confluence mocks open beside the guide. */
const stepLink = (label: string, href: string, downloadTitle: string): string => {
  const confluence = href.endsWith('/confluence-page.html');
  const example = /^examples\/.+\.html$/u.test(href) && !confluence;
  // The Confluence mock has no site menu, so it opens beside the guide instead of replacing it.
  const target = confluence ? ' target="_blank" rel="noopener"' : '';
  const download = example
    ? `<a class="step-link step-link--download" href="${href.replace(/\.html$/u, '.md')}" download>Download .md · ${escapeHtml(downloadTitle)}</a>`
    : '';
  return `<a class="step-link" href="${href}"${target}>${label}</a>${download}`;
};

const stepLinks = (item: LearnerStep): string =>
  item.links.length
    ? `<div class="step-links">${item.links
        .map(([label, href, downloadTitle = label]) => stepLink(label, href, downloadTitle))
        .join('')}</div>`
    : '';

/** Blocks of the instruction area: variant tag, actions, note, links, examples and the delivery archive note. */
interface StepParts {
  separateVariants: boolean;
  lead: string;
  actions: string;
  gitNote: string;
  links: string;
  rest: string;
  archiveNote: string;
}

const stepInstructions = (id: GuideId, index: number, parts: StepParts): string => {
  const { separateVariants, lead, actions, gitNote, links, rest } = parts;
  const css = separateVariants ? ' step-instructions--mode-a' : '';
  const tag = separateVariants ? '<p class="step-variant-tag">Option A</p>' : '';
  const note = separateVariants ? '' : gitNote;
  return `<div class="step-instructions${css}">${tag}${lead}${actions}${note}${links}${rest}${archiveHere(id, index, parts.archiveNote)}</div>`;
};

// Only delivery step 7 (index 6) carries the archive note; its h3 becomes h4 inside a step.
const DELIVERY_ARCHIVE_STEP_INDEX = 6;
const archiveHere = (id: GuideId, index: number, archiveNote: string): string =>
  id === 'delivery' && index === DELIVERY_ARCHIVE_STEP_INDEX
    ? archiveNote.replace(/<(\/?)h3>/gu, '<$1h4>')
    : '';

const stepSupplement = (item: LearnerStep, evidenceMore: string, secondary: string): string => {
  const optional = [
    evidenceMore,
    secondary,
    renderAdvanced(item),
    renderModel(item),
    ...item.actions.filter(extra),
    renderPlatformActions(item.platformActions),
  ].join('');
  return optional
    ? `<details class="step-additional"><summary>Additional</summary><div>${additionalSections(optional)}</div></details>`
    : '';
};

const stepNav = (item: LearnerStep, last: boolean): string => {
  const cls = last ? 'step-follow-up' : 'step-next';
  const label = last ? `Next: ${escapeHtml(item.nextUse.label ?? '')}` : 'Next step →';
  return `<p class="step-nav"><a class="${cls}" href="${escapeHtml(item.nextUse.href)}">${label}</a></p>`;
};

/** The example blocks of a step: the lead before the task only when the author asked for it. */
const stepExamples = (item: LearnerStep): { lead: string; rest: string } => {
  const lead = item.exampleBeforeTask ? renderExamples([item.example]) : '';
  const rest = renderExamples([lead ? undefined : item.example, ...(item.examples ?? [])]);
  return { lead, rest };
};

export const steps = (items: LearnerStep[], id: GuideId, archiveNote: string): string =>
  `<ol class="step-list step-list--beginner">${items
    .map((item, index) => {
      const figure = renderFigure(item);
      const separateVariants = item.entryMode && !item.entryMode.shared;
      const gitNote = item.gitNote ? `<p class="step-git-note">${item.gitNote}</p>` : '';
      const { lead, rest } = stepExamples(item);
      const instructions = stepInstructions(id, index, {
        separateVariants: Boolean(separateVariants),
        lead,
        actions: renderActions(item, Boolean(separateVariants)),
        gitNote,
        links: stepLinks(item),
        rest,
        archiveNote,
      });
      const levels = renderLevels(item, index, id);
      const evidence = renderEvidence(item, index + 1);
      const { trouble, secondary } = renderTrouble(item);
      const supplement = stepSupplement(item, evidence.more, secondary);
      return `<li id="${stepAnchor(item, index)}"><span class="step-number" aria-hidden="true">${index + 1}</span><div class="step-copy"><h3>${item.title}</h3>${item.legacyAnchor ? `<span id="${escapeHtml(item.legacyAnchor)}"></span>` : ''}${renderWhy(item.why)}${item.rule ?? ''}${levels}${figure}${instructions}${renderMockup(item.mockup)}${renderVariantB(item)}${separateVariants ? gitNote : ''}${evidence.lead}<p class="step-result"><strong>Result:</strong> ${item.result}</p><div class="step-tail">${trouble}${supplement}</div>${stepNav(item, index === items.length - 1)}</div></li>`;
    })
    .join('')}</ol>`;
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg>';

export const renderStepToc = (items: LearnerStep[], id: GuideId): string => {
  if (items.length === 0) return '';
  const steps = STEPS.some((entry) => entry.id === id) ? STEPS : STEPS_INTENT;
  const state = routeState(steps, id, new Set());
  const links = items
    .map((item, index) => `<li><a href="#${stepAnchor(item, index)}">${item.title}</a></li>`)
    .join('');
  // With no film on the pages there is nothing to watch, so no line counts minutes.
  const time =
    state.leftSeconds > 0
      ? `<p class="step-toc__time"><span class="step-toc__passed">completed ${minutes(state.passedSeconds)} · </span>remaining ${minutes(state.leftSeconds)} videos</p>`
      : '';
  return `<nav class="step-toc" id="step-toc" popover aria-labelledby="step-toc-title"><h2 id="step-toc-title">Contents</h2><button class="step-toc__close" type="button" popovertarget="step-toc" popovertargetaction="hide" aria-label="Close">${CLOSE_ICON}</button><ol>${links}<li><a href="#lesson-check">Self-check</a></li></ol>${time}</nav>`;
};
