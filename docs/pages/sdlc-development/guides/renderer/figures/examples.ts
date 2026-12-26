import type { GuideExample, LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { countOf, escapeHtml, list, modelIcon } from '../common.ts';

/** Long examples open collapsed with a short preview (R-1 of SHARED-CSS-FOR-INTEGRATOR). */
const PREVIEW_LINES = 12;

/** How one example is dressed up: heading tag, collapse, and the i18n marker of its pre. */
interface ExampleView {
  labelElement?: 'strong' | 'h4';
  collapsible?: boolean;
  i18nPre?: 'prompt' | 'template';
}

export const renderExample = (
  example: GuideExample | undefined,
  view: ExampleView = {},
): string => {
  const { labelElement = 'strong', collapsible = true, i18nPre } = view;
  if (!example) return '';
  const lines = example.content.split('\n');
  const long = collapsible && lines.length > PREVIEW_LINES;
  const toolbar = `<div class="example-toolbar"><${labelElement}>${escapeHtml(example.label)}</${labelElement}><button type="button" class="copy-example" aria-label="Copy: ${escapeHtml(example.label)}">Copy</button></div>`;
  // The preview carries no <code>, so the copy button keeps copying the whole block.
  const marker = i18nPre ? ` data-i18n-pre="${i18nPre}"` : '';
  const code = `<pre tabindex="0"${marker}><code>${escapeHtml(example.content)}</code></pre>`;
  const body = long
    ? `<pre class="example-preview" aria-hidden="true"${marker}>${escapeHtml(`${lines.slice(0, PREVIEW_LINES).join('\n')}\n…`)}</pre><details class="example-details"><summary>Show all · ${countOf(lines.length, '#\u00a0line|#\u00a0lines')}</summary>${code}</details>`
    : code;
  return `<div class="step-example${long ? ' step-example--long' : ''}">${toolbar}${body}<span class="copy-status" role="status" aria-live="polite"></span></div>`;
};
export const renderExamples = (examples: readonly (GuideExample | undefined)[]): string =>
  examples
    .map((example) => renderExample(example, example?.i18nPre ? { i18nPre: example.i18nPre } : {}))
    .join('');
export const renderPlatformActions = (platformActions: LearnerStep['platformActions']): string =>
  platformActions
    ? `<details class="step-platforms"><summary>Actions in GitLab</summary><div aria-label="Separate actions in GitLab">${([['GitLab · Merge Request', platformActions.gitlab]] satisfies [string, string[]][]).map(([label, actions]) => `<section><h4>${label}</h4><ol>${actions.map((action) => `<li>${action}</li>`).join('')}</ol></section>`).join('')}</div></details>`
    : '';
export const renderAdvanced = (item: LearnerStep): string => {
  const content = item.advanced;
  if (!content) return '';
  return content.trimStart().startsWith('<details')
    ? content
    : `<details class="beginner-extra"><summary>Advanced option</summary><div class="beginner-extra__body">${content}</div></details>`;
};
export const renderModel = (item: LearnerStep): string => {
  if (!item.model) return '';
  const { prompt, does, check } = item.model;
  return `<details class="step-model"><summary>${modelIcon}With an AI model</summary><div class="step-model__body">${renderExample({ label: 'What to tell the model', content: prompt }, { labelElement: 'h4', collapsible: false, i18nPre: 'prompt' })}<h4>What it will do</h4><p>${does}</p><h4>What you check</h4>${list(check)}</div></details>`;
};
export const renderTrouble = (item: LearnerStep): { trouble: string; secondary: string } => {
  const at = item.trouble.indexOf('<details');
  const text = at < 0 ? item.trouble : item.trouble.slice(0, at);
  const secondary = at < 0 ? '' : item.trouble.slice(at);
  return {
    trouble: `<details class="step-trouble"><summary>If it didn't work</summary><div>${text}</div></details>`,
    secondary,
  };
};
