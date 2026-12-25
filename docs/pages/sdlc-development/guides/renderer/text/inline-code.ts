/**
 * Inline-code typography for the guide body (runs once, when the lesson is rendered by the build).
 * - A command flag («--tools», or a bare «--») may not wrap between its two dashes: the browser treats «-|-» as a break point.
 *   The flag is wrapped in a nowrap span, so the copied text stays byte-for-byte the same.
 * - A code chip followed by punctuation («AGENTS.md:») drops its right padding, so the colon does not read as a space.
 */
import { decodeHtmlEntities } from '../../../i18n/core.ts';
import { htmlTokens, isClosingTag, tagName, withClass } from './html-text.ts';

const FLAG = /(?<![\w-])--(?:[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*)?(?!-)/gu;
const PUNCTUATION_AFTER_CODE = /^[:;,.!?)»]/u;

/** Split text into alternating plain and flag parts: even indexes are plain text, odd ones are flags. */
export const splitFlags = (text: string): string[] => {
  const parts: string[] = [];
  let last = 0;
  for (const match of text.matchAll(FLAG)) {
    parts.push(text.slice(last, match.index), match[0]);
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
};

const wrapFlags = (text: string): string =>
  splitFlags(text)
    .map((part, index) => (index % 2 === 0 ? part : `<span class="nobr-flag">${part}</span>`))
    .join('');

/** Text of these elements is not prose: a span inside SVG text would drop the flag from the scheme. */
const WITHOUT_FLAGS = new Set(['svg', 'script', 'style']);

export const keepFlagsTogether = (html: string): string => {
  let skipped = 0;
  return htmlTokens(html)
    .map((token) => {
      if (WITHOUT_FLAGS.has(tagName(token))) skipped += isClosingTag(token) ? -1 : 1;
      return token.startsWith('<') || skipped > 0 ? token : wrapFlags(token);
    })
    .join('');
};

/** The chip right before punctuation, re-styled so the colon reads attached to the code. */
const tightened = (token: string | undefined, next: string): string | undefined =>
  token !== undefined && PUNCTUATION_AFTER_CODE.test(next)
    ? withClass(token, 'code--tight')
    : undefined;

export const tightenCodePunctuation = (html: string): string => {
  const tokens = htmlTokens(html);
  let insidePre = false;
  let opening = -1;
  tokens.forEach((token, index) => {
    const name = tagName(token);
    if (name === 'pre') insidePre = !isClosingTag(token);
    if (name !== 'code' || insidePre) return;
    if (!isClosingTag(token)) {
      opening = index;
      return;
    }
    const chip = tightened(tokens[opening], decodeHtmlEntities(tokens[index + 1] ?? ''));
    if (chip !== undefined) tokens[opening] = chip;
    opening = -1;
  });
  return tokens.join('');
};
