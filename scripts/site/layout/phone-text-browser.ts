/**
 * Runs inside the page (bundled by phone-text-probe.ts): finds what a reader with enlarged phone text would
 * call broken. Every check returns `kind: text — place` lines, empty when the page is fine.
 */
export type ScaleMode = 'adjust' | 'root' | 'frozen';

type Box = { left: number; right: number; top: number; bottom: number };
type Line = Box & {
  text: string;
  place: string;
  node: Node;
  block: Element;
  floating: Element | null;
};

const SCALE_STYLE = 'phone-text-scale';
const SKIPPED = 'script, style, noscript, video, select, svg, template';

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

const blockOf = (el: Element): Element => {
  let node = el;
  while (node.parentElement && getComputedStyle(node).display.startsWith('inline'))
    node = node.parentElement;
  return node;
};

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

/**
 * A clipped line is lost for the reader. A line in a scroller is reachable, and an excerpt hidden from
 * assistive technology repeats a text that the next control opens in full.
 */
const lostPart = (el: Element, box: Box): string | null => {
  if (el.closest('pre[aria-hidden="true"]')) return null;
  const slack = (box.bottom - box.top) * 0.2 + 1;
  let alongX = true;
  let alongY = true;
  for (const node of boxesAround(el)) {
    const { overflowX, overflowY, contain } = getComputedStyle(node);
    const clip = node.getBoundingClientRect();
    const paint = /paint|content|strict/u.test(contain);
    alongX &&= !isScroller(overflowX);
    alongY &&= !isScroller(overflowY);
    const outX = box.left < clip.left - 1.5 || box.right > clip.right + 1.5;
    const outY = box.top < clip.top - slack || box.bottom > clip.bottom + slack;
    if (alongX && outX && (paint || isClip(overflowX))) return `cut by ${placeOf(node)}`;
    if (alongY && outY && (paint || isClip(overflowY))) return `cut by ${placeOf(node)}`;
  }
  // An emulated phone widens innerWidth to fit a page that is too wide; the real width stays here.
  const screenWidth = document.documentElement.clientWidth;
  return alongX && (box.left < -1.5 || box.right > screenWidth + 1.5) ? 'off screen' : null;
};

function* textNodes(skipped: string): Generator<[Text, Element]> {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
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

/** Letters fill about four fifths of a text box: a smaller overlap is only the empty edges of two boxes. */
const covers = (a: Line, b: Line): boolean => {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - b.top;
  const letters = Math.min(a.bottom - a.top, b.bottom - b.top) * 0.2;
  return across > 3 && down > Math.max(3, letters);
};

const findOverlaps = (lines: Line[], mode: ScaleMode, problems: Set<string>): void => {
  for (const [index, a] of lines.entries())
    for (const b of lines.slice(index + 1)) {
      if (b.top >= a.bottom) break;
      // Frozen line boxes squeeze the lines of one paragraph in every browser: no style can help there.
      if (a.node === b.node || (mode === 'frozen' && a.block === b.block)) continue;
      if (covers(a, b))
        problems.add(
          `${a.floating === b.floating ? 'overlap' : 'covered'}: ${a.text} × ${b.text} — ${a.place} × ${b.place}`,
        );
    }
};

/** Links inside a sentence are exempt from the 24px target size (WCAG 2.5.8). */
const checkTargets = (problems: Set<string>): void => {
  const controls = 'a[href], button, summary, input, select, [role="button"]';
  for (const el of document.querySelectorAll(controls)) {
    if (!isVisible(el) || getComputedStyle(el).display === 'inline' || el.closest('svg')) continue;
    // A tap on the label works as a tap on its field.
    const target = el.closest('label') ?? el;
    const box = target.getBoundingClientRect();
    const about = `${short(el.getAttribute('aria-label') ?? el.textContent)} — ${placeOf(el)}`;
    const lost = lostPart(target, box);
    if (lost) problems.add(`${lost}: control ${about}`);
    if (box.width < 23.5 || box.height < 23.5)
      problems.add(`small target ${Math.round(box.width)}x${Math.round(box.height)}: ${about}`);
  }
};

export const findProblems = (mode: ScaleMode): string[] => {
  const problems = new Set<string>();
  const { scrollWidth, clientWidth } = document.documentElement;
  const excess = Math.max(scrollWidth, innerWidth) - clientWidth;
  if (excess > 1) problems.add(`page is ${excess}px too wide`);
  findOverlaps(collectLines(problems), mode, problems);
  checkTargets(problems);
  return [...problems];
};

/**
 * Words cut in two by a line end, outside code, tables and drawings. Identifiers and paths (META_URL,
 * stage-4-code) may break at any place; at the usual text size plain words may not.
 */
export const findSplitWords = (): string[] => {
  const split = new Set<string>();
  const range = document.createRange();
  for (const [node, el] of textNodes(`${SKIPPED}, code, pre, table`)) {
    if (!isVisible(el)) continue;
    for (const word of node.data.matchAll(/(?<![^\s«“"(])\p{L}{3,}(?![^\s»”").,;:!?])/gu)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const tops = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
      if (tops.size > 1) split.add(`split: ${word[0]} — ${placeOf(el)}`);
    }
  }
  return [...split];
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

/** Enlarge the text of the page; 100 puts everything back. */
export const applyScale = async (mode: ScaleMode, percent: number): Promise<void> => {
  document.getElementById(SCALE_STYLE)?.remove();
  for (const el of document.querySelectorAll<HTMLElement>('[data-phone-style]')) {
    el.style.cssText = el.dataset.phoneStyle ?? '';
    delete el.dataset.phoneStyle;
  }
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
  dispatchEvent(new Event('resize'));
  await new Promise((done) => setTimeout(done, 60));
  await new Promise((done) => requestAnimationFrame(done));
};
