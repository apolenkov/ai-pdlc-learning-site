/** Geometry and line-box checks for phone-text-browser.ts: what is visible, clipped or covered on the page. */
export type ScaleMode = 'adjust' | 'root' | 'frozen';

export interface Box {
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

/** A folded excerpt is hidden from assistive technology: it repeats a text that the next control opens in full. */
const EXCERPT = 'pre[aria-hidden="true"]';
export const SKIPPED = `script, style, noscript, video, select, template, svg title, svg desc, ${EXCERPT}`;
export const MIN_BOX = 4;
const SHORT_TEXT_LENGTH = 34;
const CLIP_TOLERANCE = 1.5;
const MIN_OVERLAP = 3;
const EDGE = 0.2;
const SLACK_SHARE = 0.2;
const SQUEEZED = 0.5;

export const short = (text: string | null): string =>
  (text ?? '').replace(/\s+/gu, ' ').trim().slice(0, SHORT_TEXT_LENGTH);
const nameOf = (el: Element | null): string =>
  el ? [el.tagName.toLowerCase(), ...el.classList].join('.') : '';
export const placeOf = (el: Element): string => `${nameOf(el.parentElement)} > ${nameOf(el)}`;
const isScroller = (overflow: string): boolean => /auto|scroll/u.test(overflow);
const isClip = (overflow: string): boolean => /hidden|clip/u.test(overflow);

const isBox = (display: string): boolean => display !== 'inline' && display !== 'contents';

const nextBoxNode = (node: Element, boxes: Element[]): Element | null => {
  const { display, position } = getComputedStyle(node);
  if (isBox(display)) boxes.push(node);
  return position === 'fixed' ? null : node.parentElement;
};

/** The element and its parents up to the body or to a fixed frame, without inline boxes: they clip nothing. */
const boxesAround = (el: Element): Element[] => {
  const boxes: Element[] = [];
  let node: Element | null = el;
  while (node && node !== document.body) node = nextBoxNode(node, boxes);
  return boxes;
};

const hidesFromScreenReaders = (node: Element): boolean => {
  const { width, height } = node.getBoundingClientRect();
  const { clipPath, overflowX } = getComputedStyle(node);
  return (
    clipPath.startsWith('inset(50%') ||
    (overflowX !== 'visible' && width <= CLIP_TOLERANCE && height <= CLIP_TOLERANCE)
  );
};

export const isVisible = (el: Element): boolean =>
  el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
  !boxesAround(el).some(hidesFromScreenReaders);

const climb = (el: Element, passes: RegExp): Element => {
  let node = el;
  while (node.parentElement && passes.test(getComputedStyle(node).display))
    node = node.parentElement;
  return node;
};
/** The paragraph a line belongs to, also from inside a badge or a piece of code within it. */
export const blockOf = (el: Element): Element => climb(el, /^(?:inline|contents)/u);
/** The box that sets the length of the line. */
export const lineBoxOf = (el: Element): Element => climb(el, /^(?:inline|contents)$/u);

const floatingOf = (el: Element): Element | null =>
  boxesAround(el).find((node) => getComputedStyle(node).position === 'fixed') ?? null;

const clippedBy = (part: Box, node: Element): Box => {
  const { overflowX, overflowY } = getComputedStyle(node);
  const clip = node.getBoundingClientRect();
  const left = overflowX === 'visible' ? part.left : Math.max(part.left, clip.left);
  const right = overflowX === 'visible' ? part.right : Math.min(part.right, clip.right);
  const top = overflowY === 'visible' ? part.top : Math.max(part.top, clip.top);
  const bottom = overflowY === 'visible' ? part.bottom : Math.min(part.bottom, clip.bottom);
  return { left, right, top, bottom };
};

/** The painted part of a line: scrollers and clipping boxes hide the rest, so it cannot cover anything. */
const paintedPart = (el: Element, box: Box): Box | null => {
  let part = box;
  for (const node of boxesAround(el)) part = clippedBy(part, node);
  return part.right - part.left > 2 && part.bottom - part.top > 2 ? part : null;
};

const outOfBoundsX = (box: Box, clip: Box): boolean =>
  box.left < clip.left - CLIP_TOLERANCE || box.right > clip.right + CLIP_TOLERANCE;

const outOfBoundsY = (box: Box, clip: Box, slack: number): boolean =>
  box.top < clip.top - slack || box.bottom > clip.bottom + slack;

const escapesClip = (outside: boolean, overflow: string, paint: boolean): boolean =>
  outside && (paint || isClip(overflow));

interface ClipSlip {
  box: Box;
  lost: string | null;
}

const clipSlip = (node: Element, box: Box, slack: number): ClipSlip => {
  const { overflowX, overflowY, contain } = getComputedStyle(node);
  const clip = node.getBoundingClientRect();
  const next = { ...box };
  if (isScroller(overflowX)) Object.assign(next, { left: clip.left, right: clip.right });
  if (isScroller(overflowY)) Object.assign(next, { top: clip.top, bottom: clip.bottom });
  const paint = /paint|content|strict/u.test(contain);
  const lost =
    escapesClip(outOfBoundsX(next, clip), overflowX, paint) ||
    escapesClip(outOfBoundsY(next, clip, slack), overflowY, paint)
      ? `cut by ${placeOf(node)}`
      : null;
  return { box: next, lost };
};

/** A clipped line is lost for the reader. A line in a scroller is reachable when the scroller itself is not cut. */
export const lostPart = (el: Element, line: Box): string | null => {
  let box = { left: line.left, right: line.right, top: line.top, bottom: line.bottom };
  const slack = (line.bottom - line.top) * SLACK_SHARE + 1;
  for (const node of boxesAround(el)) {
    const slip = clipSlip(node, box, slack);
    if (slip.lost) return slip.lost;
    box = slip.box;
  }
  // An emulated phone widens innerWidth to fit a page that is too wide; the real width stays here.
  const screenWidth = document.documentElement.clientWidth;
  return box.left < -CLIP_TOLERANCE || box.right > screenWidth + CLIP_TOLERANCE
    ? 'off screen'
    : null;
};

function* textNodes(skipped: string, root: Element = document.body): Generator<[Text, Element]> {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (node instanceof Text && el && node.data.trim() && !el.closest(skipped)) yield [node, el];
  }
}

export function* visibleTextNodes(
  skipped: string,
  root: Element = document.body,
): Generator<[Text, Element]> {
  for (const [node, el] of textNodes(skipped, root)) if (isVisible(el)) yield [node, el];
}

type LineAbout = Pick<Line, 'text' | 'place' | 'node' | 'block' | 'floating'>;
interface LineScan {
  lines: Line[];
  problems: Set<string>;
}
interface BoxScan {
  scan: LineScan;
  el: Element;
  about: LineAbout;
}

const addBoxLine = ({ scan, el, about }: BoxScan, box: DOMRect): void => {
  if (box.width < MIN_BOX || box.height < MIN_BOX) return;
  const lost = lostPart(el, box);
  if (lost) scan.problems.add(`${lost}: ${about.text} — ${about.place}`);
  const part = paintedPart(el, box);
  if (part) scan.lines.push({ ...about, ...part });
};

const collectNodeLines = (scan: LineScan, node: Text, el: Element): void => {
  if (!isVisible(el)) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  const about: LineAbout = {
    text: short(node.data),
    place: placeOf(el),
    node,
    block: blockOf(el),
    floating: floatingOf(el),
  };
  for (const box of range.getClientRects()) addBoxLine({ scan, el, about }, box);
};

const collectLines = (problems: Set<string>): Line[] => {
  const scan: LineScan = { lines: [], problems };
  for (const [node, el] of textNodes(SKIPPED)) collectNodeLines(scan, node, el);
  return scan.lines.sort((a, b) => a.top - b.top);
};

const covers = (a: Line, b: Line, allowed: number): boolean => {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - b.top;
  const height = Math.min(a.bottom - a.top, b.bottom - b.top);
  return across > MIN_OVERLAP && down > Math.max(MIN_OVERLAP, height * allowed);
};

/** An ellipsis makes the browser report one line of text twice: in full and shortened. */
const isSameLine = (a: Line, b: Line): boolean => a.node === b.node && a.top === b.top;

const overlapMessage = (a: Line, b: Line): string =>
  `${a.floating === b.floating ? 'overlap' : 'covered'}: ${a.text} × ${b.text} — ${a.place} × ${b.place}`;

const allowedOverlap = (mode: ScaleMode, a: Line, b: Line): number =>
  mode === 'frozen' && a.block === b.block ? SQUEEZED : EDGE;

interface OverlapScan {
  mode: ScaleMode;
  problems: Set<string>;
}

const untilBottom = (a: Line, next: readonly Line[]): readonly Line[] => {
  const end = next.findIndex((b) => b.top >= a.bottom);
  return end < 0 ? next : next.slice(0, end);
};

const overlapsWith = (scan: OverlapScan, a: Line, b: Line): boolean =>
  !isSameLine(a, b) && covers(a, b, allowedOverlap(scan.mode, a, b));

const recordOverlaps = (scan: OverlapScan, a: Line, next: readonly Line[]): void => {
  for (const b of untilBottom(a, next))
    if (overlapsWith(scan, a, b)) scan.problems.add(overlapMessage(a, b));
};

export const findLineProblems = (mode: ScaleMode, problems: Set<string>): void => {
  const lines = collectLines(problems);
  const scan: OverlapScan = { mode, problems };
  for (const [index, a] of lines.entries()) recordOverlaps(scan, a, lines.slice(index + 1));
};
