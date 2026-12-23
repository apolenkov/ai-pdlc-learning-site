/**
 * Runs inside the page (bundled by phone-text-probe.ts): finds what a reader with enlarged phone text would
 * call broken. Every check returns `kind: text — place` lines, empty when the page is fine.
 */
export type ScaleMode = 'adjust' | 'root' | 'frozen';

let percentNow = 100;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
type Line = Box & {
  text: string;
  place: string;
  node: Node;
  block: Element;
  floating: Element | null;
};

const SCALE_STYLE = 'phone-text-scale';
const STILL_STYLE = 'phone-text-still';
/** A folded excerpt is hidden from assistive technology: it repeats a text that the next control opens in full. */
const EXCERPT = 'pre[aria-hidden="true"]';
const SKIPPED = `script, style, noscript, video, select, template, svg title, svg desc, ${EXCERPT}`;

const short = (text: string | null): string =>
  (text ?? '').replace(/\s+/gu, ' ').trim().slice(0, 34);
const nameOf = (el: Element | null): string =>
  el ? [el.tagName.toLowerCase(), ...el.classList].join('.') : '';
const placeOf = (el: Element): string => `${nameOf(el.parentElement)} > ${nameOf(el)}`;
const isScroller = (overflow: string): boolean => /auto|scroll/u.test(overflow);
const isClip = (overflow: string): boolean => /hidden|clip/u.test(overflow);

/** The element and its parents up to the body or to a fixed frame, without inline boxes: they clip nothing. */
const boxesAround = (el: Element): Element[] => {
  const boxes: Element[] = [];
  for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
    const { display, position } = getComputedStyle(node);
    if (display !== 'inline' && display !== 'contents') boxes.push(node);
    if (position === 'fixed') break;
  }
  return boxes;
};

const isForScreenReaders = (el: Element): boolean =>
  boxesAround(el).some((node) => {
    const { width, height } = node.getBoundingClientRect();
    const { clipPath, overflowX } = getComputedStyle(node);
    return (
      clipPath.startsWith('inset(50%') || (overflowX !== 'visible' && width <= 1.5 && height <= 1.5)
    );
  });

const isVisible = (el: Element): boolean =>
  el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
  !isForScreenReaders(el);

const climb = (el: Element, passes: RegExp): Element => {
  let node = el;
  while (node.parentElement && passes.test(getComputedStyle(node).display))
    node = node.parentElement;
  return node;
};
/** The paragraph a line belongs to, also from inside a badge or a piece of code within it. */
const blockOf = (el: Element): Element => climb(el, /^(?:inline|contents)/u);
/** The box that sets the length of the line. */
const lineBoxOf = (el: Element): Element => climb(el, /^(?:inline|contents)$/u);

const floatingOf = (el: Element): Element | null =>
  boxesAround(el).find((node) => getComputedStyle(node).position === 'fixed') ?? null;

/** The painted part of a line: scrollers and clipping boxes hide the rest, so it cannot cover anything. */
const paintedPart = (el: Element, { left, right, top, bottom }: Box): Box | null => {
  const part = { left, right, top, bottom };
  for (const node of boxesAround(el)) {
    const { overflowX, overflowY } = getComputedStyle(node);
    const clip = node.getBoundingClientRect();
    if (overflowX !== 'visible') {
      part.left = Math.max(part.left, clip.left);
      part.right = Math.min(part.right, clip.right);
    }
    if (overflowY !== 'visible') {
      part.top = Math.max(part.top, clip.top);
      part.bottom = Math.min(part.bottom, clip.bottom);
    }
  }
  return part.right - part.left > 2 && part.bottom - part.top > 2 ? part : null;
};

/** A clipped line is lost for the reader. A line in a scroller is reachable when the scroller itself is not cut. */
const lostPart = (el: Element, line: Box): string | null => {
  const box = { left: line.left, right: line.right, top: line.top, bottom: line.bottom };
  const slack = (line.bottom - line.top) * 0.2 + 1;
  for (const node of boxesAround(el)) {
    const { overflowX, overflowY, contain } = getComputedStyle(node);
    const clip = node.getBoundingClientRect();
    const paint = /paint|content|strict/u.test(contain);
    if (isScroller(overflowX)) Object.assign(box, { left: clip.left, right: clip.right });
    if (isScroller(overflowY)) Object.assign(box, { top: clip.top, bottom: clip.bottom });
    const outX = box.left < clip.left - 1.5 || box.right > clip.right + 1.5;
    const outY = box.top < clip.top - slack || box.bottom > clip.bottom + slack;
    if ((outX && (paint || isClip(overflowX))) || (outY && (paint || isClip(overflowY))))
      return `cut by ${placeOf(node)}`;
  }
  // An emulated phone widens innerWidth to fit a page that is too wide; the real width stays here.
  const screenWidth = document.documentElement.clientWidth;
  return box.left < -1.5 || box.right > screenWidth + 1.5 ? 'off screen' : null;
};

function* textNodes(skipped: string, root: Element = document.body): Generator<[Text, Element]> {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (node instanceof Text && el && node.data.trim() && !el.closest(skipped)) yield [node, el];
  }
}

const collectLines = (problems: Set<string>): Line[] => {
  const lines: Line[] = [];
  for (const [node, el] of textNodes(SKIPPED)) {
    if (!isVisible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const about = {
      text: short(node.data),
      place: placeOf(el),
      node,
      block: blockOf(el),
      floating: floatingOf(el),
    };
    for (const box of range.getClientRects()) {
      if (box.width < 4 || box.height < 4) continue;
      const lost = lostPart(el, box);
      if (lost) problems.add(`${lost}: ${about.text} — ${about.place}`);
      const part = paintedPart(el, box);
      if (part) lines.push({ ...about, ...part });
    }
  }
  return lines.sort((a, b) => a.top - b.top);
};

/** The part of a line that another one may take: letters fill about four fifths of a text box, the rest is empty edges. */
const EDGE = 0.2;
/**
 * Frozen line boxes squeeze the lines of one paragraph in every browser, and no style can help there. Lines
 * that lose half of their height are unreadable all the same.
 */
const SQUEEZED = 0.5;

const covers = (a: Line, b: Line, allowed: number): boolean => {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - b.top;
  const height = Math.min(a.bottom - a.top, b.bottom - b.top);
  return across > 3 && down > Math.max(3, height * allowed);
};

/** An ellipsis makes the browser report one line of text twice: in full and shortened. */
const isSameLine = (a: Line, b: Line): boolean => a.node === b.node && a.top === b.top;

const findOverlaps = (lines: Line[], mode: ScaleMode, problems: Set<string>): void => {
  for (const [index, a] of lines.entries())
    for (const b of lines.slice(index + 1)) {
      if (b.top >= a.bottom) break;
      if (isSameLine(a, b)) continue;
      if (covers(a, b, mode === 'frozen' && a.block === b.block ? SQUEEZED : EDGE))
        problems.add(
          `${a.floating === b.floating ? 'overlap' : 'covered'}: ${a.text} × ${b.text} — ${a.place} × ${b.place}`,
        );
    }
};

const LETTER = /[\p{L}\p{N}]/u;

/**
 * A link among the words of a sentence is exempt from the 24px target size (WCAG 2.5.8), a link on its own is
 * not. A line break or a nested block ends the sentence.
 */
const isInSentence = (el: Element): boolean => {
  if (getComputedStyle(el).display !== 'inline') return false;
  const block = blockOf(el);
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let words = false;
  let link = false;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node === el) link = true;
    else if (node instanceof Element) {
      const ends =
        node.tagName === 'BR' || !/^(?:inline|contents)/u.test(getComputedStyle(node).display);
      if (ends && link) return words;
      if (ends) words = false;
    } else if (node instanceof Text && !node.parentElement?.closest('a[href]'))
      words ||= LETTER.test(node.data);
  }
  return words;
};

const checkTargets = (problems: Set<string>): void => {
  const controls = 'a[href], button, summary, input, select, [role="button"]';
  for (const el of document.querySelectorAll(controls)) {
    if (!isVisible(el) || el.closest('svg') || isInSentence(el)) continue;
    // A tap on the label works as a tap on its field; an inline label is lower than the field in it.
    const label = el.closest('label');
    const heightOf = (node: Element): number => node.getBoundingClientRect().height;
    const target = label && heightOf(label) > heightOf(el) ? label : el;
    const box = target.getBoundingClientRect();
    const about = `${short(el.getAttribute('aria-label') ?? el.textContent)} — ${placeOf(el)}`;
    const lost = lostPart(target, box);
    if (lost) problems.add(`${lost}: control ${about}`);
    if (box.width < 23.5 || box.height < 23.5)
      problems.add(`small target ${Math.round(box.width)}x${Math.round(box.height)}: ${about}`);
  }
};

const firstLineOf = (target: Element): DOMRect | undefined => {
  const range = document.createRange();
  for (const [node, el] of textNodes(SKIPPED, target)) {
    if (!isVisible(el)) continue;
    range.selectNodeContents(node);
    const line = [...range.getClientRects()].find(({ width, height }) => width > 4 && height > 4);
    if (line) return line;
  }
  return undefined;
};

/** After a jump to an anchor its first line must not hide under the menu. */
const checkAnchors = (problems: Set<string>): void => {
  const ids = new Set(
    [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map(({ hash }) =>
      decodeURIComponent(hash.slice(1)),
    ),
  );
  for (const id of ids) {
    const target = document.getElementById(id);
    if (!target || !isVisible(target)) continue;
    target.scrollIntoView({ behavior: 'instant', block: 'start' });
    const line = firstLineOf(target);
    if (!line) continue;
    const middle = (line.top + line.bottom) / 2;
    const hit = document.elementFromPoint(line.left + Math.min(line.width / 2, 40), middle);
    if (middle < 0 || (hit && !target.contains(hit) && !hit.contains(target)))
      problems.add(`hidden after a jump: #${id} under ${hit ? placeOf(hit) : 'the top edge'}`);
  }
  scrollTo({ top: 0, behavior: 'instant' });
};

const CODE = 'code, pre, kbd, samp';
/** Addresses and names from code may continue on the next line at any place; two words with a slash may not. */
const IDENTIFIER = /:\/\/|[_@#=<>{}\\]|\.\w/u;
/** A column below this part of the screen is too narrow for text: stack it instead of splitting words. */
const NARROW = 0.44;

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

/**
 * Splitting is the last resort: it may happen only when the word, with the characters glued to it, is wider
 * than its line, and the line itself is not a narrow column. Where a dictionary exists the word gets a
 * hyphen; a system without one (Linux, some Android phones) breaks it as it is.
 */
const isUnavoidable = (range: Range, el: HTMLElement): boolean => {
  const block = lineBoxOf(el);
  const { paddingLeft, paddingRight } = getComputedStyle(block);
  const line = block.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  const right = block.getBoundingClientRect().right - parseFloat(paddingRight);
  const left = block.getBoundingClientRect().left + parseFloat(paddingLeft);
  const styled = [...new Set([el, ...(block instanceof HTMLElement ? [block] : [])])];
  const before = styled.map(({ style }) => style.cssText);
  for (const { style } of styled) style.setProperty('hyphens', 'manual', 'important');
  const hyphenated = !isBroken(range);
  for (const { style } of styled) {
    style.setProperty('overflow-wrap', 'normal', 'important');
    style.setProperty('word-break', 'normal', 'important');
  }
  const { startContainer: node, startOffset, endOffset } = range;
  const run = node instanceof Text ? runAround(node, startOffset, endOffset) : range;
  const { width } = run.getBoundingClientRect();
  const word = range.getBoundingClientRect();
  for (const [index, { style }] of styled.entries()) style.cssText = before[index] ?? '';
  const overflows = width > line - 0.5 || word.right > right + 0.5 || word.left < left - 0.5;
  // Twice the size leaves half a line even in a full-width block, so the column width is not judged there.
  const roomy = percentNow > 160 || line > document.documentElement.clientWidth * NARROW;
  return hyphenated || (overflows && roomy);
};

/** Words and numbers cut in two by a line end without a hyphen. */
const findSplitWords = (problems: Set<string>): void => {
  const range = document.createRange();
  for (const [node, el] of textNodes(`${SKIPPED}, ${CODE}`)) {
    if (!(el instanceof HTMLElement) || !isVisible(el)) continue;
    for (const token of node.data.matchAll(/\S+/gu)) {
      if (IDENTIFIER.test(token[0])) continue;
      for (const word of token[0].matchAll(/[\p{L}\p{N}]{2,}/gu)) {
        range.setStart(node, token.index + word.index);
        range.setEnd(node, token.index + word.index + word[0].length);
        if (isBroken(range) && !isUnavoidable(range, el))
          problems.add(`split word: ${word[0]} — ${placeOf(el)}`);
      }
    }
  }
};

export const findProblems = (mode: ScaleMode): string[] => {
  const problems = new Set<string>();
  const { scrollWidth, clientWidth } = document.documentElement;
  const excess = Math.max(scrollWidth, innerWidth) - clientWidth;
  if (excess > 1) problems.add(`page is ${excess}px too wide`);
  findOverlaps(collectLines(problems), mode, problems);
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
    el.style.setProperty('font-size', `${(size * percent) / 100}px`, 'important');
    el.style.setProperty('line-height', lineHeight, 'important');
  }
};

/** Scripts that measure the page answer to a resize in the next frame. */
const settle = async (): Promise<void> => {
  dispatchEvent(new Event('resize'));
  await new Promise((done) => setTimeout(done, 30));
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

/** Enlarge the text of the page; 100 puts everything back. */
export const applyScale = async (mode: ScaleMode, percent: number): Promise<void> => {
  stopTransitions();
  percentNow = percent;
  const rootStyle = document.getElementById(SCALE_STYLE);
  rootStyle?.remove();
  for (const el of document.querySelectorAll<HTMLElement>('[data-phone-style]')) {
    el.style.cssText = el.dataset.phoneStyle ?? '';
    delete el.dataset.phoneStyle;
  }
  // Without this pause sizes in rem still follow the old root, and frozen text would grow twice.
  if (rootStyle) await settle();
  if (percent !== 100 && mode === 'frozen') freezeLineBoxes(percent);
  else if (percent !== 100) {
    const style = document.createElement('style');
    style.id = SCALE_STYLE;
    style.textContent =
      mode === 'root'
        ? `html { font-size: ${percent}% !important; }`
        : `html { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important; }`;
    document.head.append(style);
  }
  await settle();
};
