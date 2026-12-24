/**
 * Runs inside the page (bundled by phone-text-probe.ts): finds what a reader with enlarged phone text would
 * call broken. Every check returns `kind: text — place` lines, empty when the page is fine.
 */
import {
  blockOf,
  findLineProblems,
  isVisible,
  lineBoxOf,
  lostPart,
  MIN_BOX,
  placeOf,
  type ScaleMode,
  short,
  SKIPPED,
  visibleTextNodes,
} from './phone-text-lines.ts';

export type { ScaleMode } from './phone-text-lines.ts';

const FULL_PERCENT = 100;
const scaleState = { percent: FULL_PERCENT };
const SCALE_STYLE = 'phone-text-scale';
const STILL_STYLE = 'phone-text-still';
const MIN_TARGET = 23.5;
const OVERFLOW_TOLERANCE = 0.5;
const ANCHOR_REACH = 40;
const NARROW = 0.44;
const ROOMY_PERCENT = 160;
const SETTLE_DELAY_MS = 30;

const LETTER = /[\p{L}\p{N}]/u;

/**
 * A link among the words of a sentence is exempt from the 24px target size (WCAG 2.5.8), a link on its own is
 * not. A line break or a nested block ends the sentence.
 */
const endsSentence = (node: Element): boolean =>
  node.tagName === 'BR' || !/^(?:inline|contents)/u.test(getComputedStyle(node).display);
const isSentenceWord = (node: Text): boolean =>
  !node.parentElement?.closest('a[href]') && LETTER.test(node.data);
type SentenceEffect = 'link' | 'word' | 'none' | 'end' | 'stop';
const textEffect = (node: Text): SentenceEffect => (isSentenceWord(node) ? 'word' : 'none');
const elementEffect = (node: Element, linked: boolean): SentenceEffect => {
  if (!endsSentence(node)) return 'none';
  return linked ? 'stop' : 'end';
};
const sentenceEffect = (node: Node, el: Element, linked: boolean): SentenceEffect => {
  if (node === el) return 'link';
  if (node instanceof Text) return textEffect(node);
  if (node instanceof Element) return elementEffect(node, linked);
  return 'none';
};

const sentenceNodes = (root: Element): Node[] => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const nodes: Node[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
};

interface SentenceState {
  words: boolean;
  linked: boolean;
  stopped: boolean;
}

const nextSentenceState = (state: SentenceState, node: Node, el: Element): SentenceState => {
  if (state.stopped) return state;
  const effect = sentenceEffect(node, el, state.linked);
  if (effect === 'stop') return { ...state, stopped: true };
  if (effect === 'end') return { ...state, words: false };
  if (effect === 'link') return { ...state, linked: true };
  if (effect === 'word') return { ...state, words: true };
  return state;
};

const isInSentence = (el: Element): boolean => {
  if (getComputedStyle(el).display !== 'inline') return false;
  const initial: SentenceState = { words: false, linked: false, stopped: false };
  const result = sentenceNodes(blockOf(el)).reduce(
    (state, node) => nextSentenceState(state, node, el),
    initial,
  );
  return result.words;
};

const tapTargetOf = (el: Element): Element => {
  const label = el.closest('label');
  if (!label) return el;
  // A tap on the label works as a tap on its field; an inline label is lower than the field in it.
  return label.getBoundingClientRect().height > el.getBoundingClientRect().height ? label : el;
};

const smallTarget = (box: DOMRect): boolean => box.width < MIN_TARGET || box.height < MIN_TARGET;

const checkTarget = (el: Element, problems: Set<string>): void => {
  if (!isVisible(el) || el.closest('svg') || isInSentence(el)) return;
  const target = tapTargetOf(el);
  const box = target.getBoundingClientRect();
  const about = `${short(el.getAttribute('aria-label') ?? el.textContent)} — ${placeOf(el)}`;
  const lost = lostPart(target, box);
  if (lost) problems.add(`${lost}: control ${about}`);
  if (smallTarget(box))
    problems.add(`small target ${Math.round(box.width)}x${Math.round(box.height)}: ${about}`);
};

const TARGET_CONTROLS = 'a[href], button, summary, input, select, [role="button"]';

const checkTargets = (problems: Set<string>): void => {
  for (const el of document.querySelectorAll(TARGET_CONTROLS)) checkTarget(el, problems);
};

const firstBoxOf = (range: Range): DOMRect | undefined =>
  [...range.getClientRects()].find(({ width, height }) => width > MIN_BOX && height > MIN_BOX);

const firstLineOf = (target: Element): DOMRect | undefined => {
  const range = document.createRange();
  for (const [node] of visibleTextNodes(SKIPPED, target)) {
    range.selectNodeContents(node);
    const line = firstBoxOf(range);
    if (line) return line;
  }
  return undefined;
};

const isHiddenHit = (target: Element, hit: Element | null): boolean =>
  hit !== null && !target.contains(hit) && !hit.contains(target);

const anchorProblem = (id: string, target: Element): string | null => {
  const line = firstLineOf(target);
  if (!line) return null;
  const middle = (line.top + line.bottom) / 2;
  const hit = document.elementFromPoint(line.left + Math.min(line.width / 2, ANCHOR_REACH), middle);
  if (middle < 0 || isHiddenHit(target, hit))
    return `hidden after a jump: #${id} under ${hit ? placeOf(hit) : 'the top edge'}`;
  return null;
};

const checkAnchor = (id: string, problems: Set<string>): void => {
  const target = document.getElementById(id);
  if (!target || !isVisible(target)) return;
  target.scrollIntoView({ behavior: 'instant', block: 'start' });
  const problem = anchorProblem(id, target);
  if (problem) problems.add(problem);
};

/** After a jump to an anchor its first line must not hide under the menu. */
const checkAnchors = (problems: Set<string>): void => {
  const ids = new Set(
    [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map(({ hash }) =>
      decodeURIComponent(hash.slice(1)),
    ),
  );
  for (const id of ids) checkAnchor(id, problems);
  scrollTo({ top: 0, behavior: 'instant' });
};

const CODE = 'code, pre, kbd, samp';
/** Addresses and names from code may continue on the next line at any place; two words with a slash may not. */
const IDENTIFIER = /:\/\/|[_@#=<>{}\\]|\.\w/u;
const WORD_CHARS = /[\p{L}\p{N}]{2,}/gu;

const isBroken = (range: Range): boolean =>
  new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1;

/** What stays on one line when nothing may split: no-break spaces glue words, a hyphen lets them part. */
const RUN = /[^ \t\r\n\f-]+/gu;

const runAround = (node: Text, start: number, end: number): Range => {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  for (const run of node.data.matchAll(RUN))
    if (run.index <= start && run.index + run[0].length >= end) {
      range.setStart(node, run.index);
      range.setEnd(node, run.index + run[0].length);
    }
  return range;
};

interface LineMeasure {
  line: number;
  left: number;
  right: number;
}

const lineMeasure = (block: Element): LineMeasure => {
  const { paddingLeft, paddingRight } = getComputedStyle(block);
  const rect = block.getBoundingClientRect();
  const line = block.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  return {
    line,
    left: rect.left + parseFloat(paddingLeft),
    right: rect.right - parseFloat(paddingRight),
  };
};

const styledElements = (el: HTMLElement, block: Element): HTMLElement[] => [
  ...new Set([el, ...(block instanceof HTMLElement ? [block] : [])]),
];

const setHyphensManual = (elements: readonly HTMLElement[]): string[] => {
  const before = elements.map(({ style }) => style.cssText);
  for (const { style } of elements) style.setProperty('hyphens', 'manual', 'important');
  return before;
};

const setOverflowRules = (elements: readonly HTMLElement[]): void => {
  for (const { style } of elements) {
    style.setProperty('overflow-wrap', 'normal', 'important');
    style.setProperty('word-break', 'normal', 'important');
  }
};

const restoreStyles = (elements: readonly HTMLElement[], before: readonly string[]): void => {
  for (const [index, { style }] of elements.entries()) style.cssText = before[index] ?? '';
};

const runOfRange = (range: Range): Range => {
  const { startContainer: node, startOffset, endOffset } = range;
  return node instanceof Text ? runAround(node, startOffset, endOffset) : range;
};

const exceedsLine = (range: Range, run: Range, measure: LineMeasure): boolean => {
  const { width } = run.getBoundingClientRect();
  const word = range.getBoundingClientRect();
  return (
    width > measure.line - OVERFLOW_TOLERANCE ||
    word.right > measure.right + OVERFLOW_TOLERANCE ||
    word.left < measure.left - OVERFLOW_TOLERANCE
  );
};

const hasRoomyLine = (line: number): boolean =>
  scaleState.percent > ROOMY_PERCENT || line > document.documentElement.clientWidth * NARROW;

/**
 * Splitting is the last resort: it may happen only when the word, with the characters glued to it, is wider
 * than its line, and the line itself is not a narrow column. Where a dictionary exists the word gets a
 * hyphen; a system without one (Linux, some Android phones) breaks it as it is.
 */
const isUnavoidable = (range: Range, el: HTMLElement): boolean => {
  const block = lineBoxOf(el);
  const measure = lineMeasure(block);
  const styled = styledElements(el, block);
  const before = setHyphensManual(styled);
  const hyphenated = !isBroken(range);
  setOverflowRules(styled);
  const run = runOfRange(range);
  const overflows = exceedsLine(range, run, measure);
  restoreStyles(styled, before);
  // Twice the size leaves half a line even in a full-width block, so the column width is not judged there.
  return hyphenated || (overflows && hasRoomyLine(measure.line));
};

interface WordScan {
  problems: Set<string>;
  node: Text;
  el: HTMLElement;
}

const checkSplitWord = (scan: WordScan, tokenStart: number, word: RegExpMatchArray): void => {
  const from = tokenStart + (word.index ?? 0);
  const range = document.createRange();
  range.setStart(scan.node, from);
  range.setEnd(scan.node, from + word[0].length);
  if (isBroken(range) && !isUnavoidable(range, scan.el))
    scan.problems.add(`split word: ${word[0]} — ${placeOf(scan.el)}`);
};

const scanSplitToken = (scan: WordScan, token: RegExpMatchArray): void => {
  if (IDENTIFIER.test(token[0])) return;
  for (const word of token[0].matchAll(WORD_CHARS)) checkSplitWord(scan, token.index ?? 0, word);
};

const scanNodeWords = (scan: WordScan): void => {
  for (const token of scan.node.data.matchAll(/\S+/gu)) scanSplitToken(scan, token);
};

/** Words and numbers cut in two by a line end without a hyphen. */
const findSplitWords = (problems: Set<string>): void => {
  for (const [node, el] of visibleTextNodes(`${SKIPPED}, ${CODE}`)) {
    if (el instanceof HTMLElement) scanNodeWords({ problems, node, el });
  }
};

export const findProblems = (mode: ScaleMode): string[] => {
  const problems = new Set<string>();
  const { scrollWidth, clientWidth } = document.documentElement;
  const excess = Math.max(scrollWidth, innerWidth) - clientWidth;
  if (excess > 1) problems.add(`page is ${excess}px too wide`);
  findLineProblems(mode, problems);
  checkTargets(problems);
  findSplitWords(problems);
  checkAnchors(problems);
  return [...problems];
};

const freezeLineBoxes = (percent: number): void => {
  const sizes = [...document.body.querySelectorAll<HTMLElement>('*')]
    .filter((el) => el instanceof HTMLElement)
    .map((el) => {
      const { fontSize, lineHeight } = getComputedStyle(el);
      return { el, size: parseFloat(fontSize), lineHeight };
    });
  for (const { el, size, lineHeight } of sizes) {
    el.dataset.phoneStyle = el.style.cssText;
    el.style.setProperty('font-size', `${(size * percent) / FULL_PERCENT}px`, 'important');
    el.style.setProperty('line-height', lineHeight, 'important');
  }
};

/** Scripts that measure the page answer to a resize in the next frame. */
const settle = async (): Promise<void> => {
  dispatchEvent(new Event('resize'));
  await new Promise((done) => setTimeout(done, SETTLE_DELAY_MS));
  await new Promise((done) => requestAnimationFrame(done));
};

/**
 * With reduced motion the site keeps transitions of .01ms on every property. An inherited font size then
 * changes one nesting level per frame, and a check would read half of the old sizes.
 */
const stopTransitions = (): void => {
  if (document.getElementById(STILL_STYLE)) return;
  const style = document.createElement('style');
  style.id = STILL_STYLE;
  style.textContent = '*, *::before, *::after { transition: none !important; }';
  document.head.append(style);
};

const restoreFrozenStyles = (): void => {
  for (const el of document.querySelectorAll<HTMLElement>('[data-phone-style]')) {
    el.style.cssText = el.dataset.phoneStyle ?? '';
    delete el.dataset.phoneStyle;
  }
};

const scaleCss = (mode: ScaleMode, percent: number): string =>
  mode === 'root'
    ? `html { font-size: ${percent}% !important; }`
    : `html { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important; }`;

const applyTextStyle = (mode: ScaleMode, percent: number): void => {
  if (percent === FULL_PERCENT) return;
  if (mode === 'frozen') {
    freezeLineBoxes(percent);
    return;
  }
  const style = document.createElement('style');
  style.id = SCALE_STYLE;
  style.textContent = scaleCss(mode, percent);
  document.head.append(style);
};

/** Enlarge the text of the page; 100 puts everything back. */
export const applyScale = async (mode: ScaleMode, percent: number): Promise<void> => {
  stopTransitions();
  scaleState.percent = percent;
  const rootStyle = document.getElementById(SCALE_STYLE);
  rootStyle?.remove();
  restoreFrozenStyles();
  // Without this pause sizes in rem still follow the old root, and frozen text would grow twice.
  if (rootStyle) await settle();
  applyTextStyle(mode, percent);
  await settle();
};
