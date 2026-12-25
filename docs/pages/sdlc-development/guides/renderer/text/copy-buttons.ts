import { decodeHtmlEntities } from '../../../i18n/core.ts';
import { escapeAttribute, htmlTokens } from './html-text.ts';

/**
 * The caption names the block's own action: the page repeats the "Via terminal" disclosure nine
 * times, so the first command line is the only per-block context the shared layer gets (R-3).
 */
const CONTEXT_LIMIT = 44;
const ELLIPSIS_RESERVE = 3;

/** Words of the action that fit the limit; the loop stops before a word would cross it. */
const keptWords = (action: string): string => {
  let kept = '';
  for (const word of action.split(/\s+/u)) {
    const next = kept ? `${kept} ${word}` : word;
    if (next.length > CONTEXT_LIMIT) break;
    kept = next;
  }
  return kept;
};

/** Cut a long command at a word boundary so a name or a flag never ends mid-token; a single huge token is cut hard. */
export const truncateContext = (action: string): string => {
  if (action.length <= CONTEXT_LIMIT) return action;
  const kept = keptWords(action);
  return kept ? `${kept}…` : `${action.slice(0, CONTEXT_LIMIT - ELLIPSIS_RESERVE).trimEnd()}…`;
};

const contextLabel = (body: string): string => {
  const firstLine =
    decodeHtmlEntities(
      htmlTokens(body)
        .filter((token) => !token.startsWith('<'))
        .join(''),
    )
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? '';
  return truncateContext(firstLine.replace(/^\$\s*/u, '').trim());
};

/**
 * A terminal block is a real command block: a <pre> that carries a <code> child and no tabindex of its own.
 * The R-1 example preview is plain text (no code, aria-hidden) and must stay out of the enhancer —
 * otherwise it gets a second, dead copy button and becomes focusable while hidden.
 */
const isTerminalBlock = (attributes: string, body: string): boolean =>
  !/\stabindex\s*=/u.test(attributes) && /<code\b/u.test(body);

/** Terminal command blocks (<pre><code> inside a collapsed "Via terminal") get the same copy button as exercise blocks. */
export const addTerminalCopyButtons = (html: string): string =>
  html.replace(/<pre\b([^>]*)>([\s\S]*?)<\/pre>/gu, (block, attributes: string, body: string) => {
    if (!isTerminalBlock(attributes, body)) return block;
    // The caption repeated the command below, so only the screen-reader name stays (owner, A).
    const label = escapeAttribute(`Copy: ${contextLabel(body) || 'command text'}`);
    return `<div class="terminal-copy"><div class="example-toolbar"><strong></strong><button type="button" class="copy-example" aria-label="${label}">Copy</button></div><pre${attributes} tabindex="0">${body}</pre><span class="copy-status" role="status" aria-live="polite"></span></div>`;
  });

/**
 * How long the button itself shows "Copied ✓": the eye is on the button, not on a line below the
 * block.
 */
const COPIED_MS = 2000;
const COPIED_LABEL = 'Copied ✓';

const showCopied = (button: HTMLButtonElement): void => {
  const idle = button.dataset.idleLabel ?? button.textContent;
  Object.assign(button.dataset, { idleLabel: idle });
  Object.assign(button, { textContent: COPIED_LABEL });
  button.setAttribute('data-copied', '');
  window.setTimeout(() => {
    Object.assign(button, { textContent: idle });
    button.removeAttribute('data-copied');
  }, COPIED_MS);
};

const copyExample = async (button: HTMLButtonElement): Promise<void> => {
  const block = button.closest('.step-example, .terminal-copy');
  const status = block?.querySelector('.copy-status');
  const code = block?.querySelector('code');
  if (!status || !code) return;
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.removeAttribute('data-copy-state');
    status.textContent = 'Copied';
    showCopied(button);
  } catch {
    status.setAttribute('data-copy-state', 'error');
    status.textContent = 'Copying failed. Select the block text and copy it manually.';
  }
};

export const mountCopyButtons = (): void => {
  document.querySelectorAll<HTMLButtonElement>('.copy-example').forEach((button) => {
    button.addEventListener('click', () => {
      copyExample(button).catch(() => undefined);
    });
  });
};
