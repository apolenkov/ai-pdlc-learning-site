// Gap check: catches elements that touch or overlap before a person sees the screen.
// Use checkLayoutGaps(page, exceptions) to check all standard screen sizes.
// The collector runs inside the page: the repository keeps "DOM" in the lib of its tsconfig.

/** Smallest distance between two neighboring elements, px. */
export const MIN_GAP = 8;
/** Smallest distance between two blocks (section, form, table, card, button bar), px. */
export const MIN_BLOCK_GAP = 16;
const TEXT_LIMIT = 30;
const PATH_DEPTH = 3;
/** A pinned box is named by its path; pages never nest deeper than this. */
const HOME_DEPTH = 24;
const EPSILON = 1;
const PHONE = 360;
const TABLET = 768;
const DESKTOP = 1440;
const FONT_NORMAL = 100;
const FONT_LARGE = 160;
const VIEWPORT_HEIGHT = 800;
const PX_PRECISION = 10;

const normalScreens = [PHONE, TABLET, DESKTOP].map((width) => ({
  width,
  fontPercent: FONT_NORMAL,
}));
const SCREENS = [...normalScreens, { width: PHONE, fontPercent: FONT_LARGE }];

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface GapException {
  readonly selector: string;
  readonly reason: string;
}

interface CellText {
  readonly owner: number;
  readonly table: number;
  readonly runs: readonly Rect[];
}

export interface GapItem {
  readonly cell?: CellText | undefined;
  /** DOM identity distinguishes clipped descendants from unrelated nearby boxes. */
  readonly nodeIndex?: number;
  readonly horizontalFrame?: { readonly id: number; readonly rect: Rect } | undefined;
  readonly scrollParents?: readonly number[];
  readonly selector: string;
  readonly text: string;
  readonly rect: Rect;
  /** A tag that is a block on its own: section, form, table, card. */
  readonly blockTag: boolean;
  /** Inline text (a link inside a paragraph): text flows, so neighbors need no gap. */
  readonly inline: boolean;
  /** The path of the pinned box the element sits in, null for the page flow. */
  readonly home: string | null;
  /** That pinned box is a header bar: it spans the whole page. A side column is not a bar. */
  readonly bar: boolean;
  /** Exception selectors that matched this element in the page. */
  readonly exceptions: readonly string[];
}

export interface PageData {
  readonly width: number;
  readonly items: readonly GapItem[];
}

/** What the script answers is unknown outside the page; only its collected shape enters the check. */
const isPageData = (value: unknown): value is PageData =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  typeof Reflect.get(value, 'width') === 'number' &&
  Array.isArray(Reflect.get(value, 'items'));

interface CollectConfig {
  readonly exceptions: readonly string[];
  readonly textLimit: number;
  readonly depth: number;
  /** A pinned box is named by its path; pages never nest deeper than this. */
  readonly homeDepth: number;
}

/** What a page driver has to offer: page.evaluate with a script string and a viewport setter. */
export interface GapPage {
  evaluate(script: string): Promise<unknown>;
  setViewportSize(size: { readonly width: number; readonly height: number }): Promise<void>;
}

/* The functions below run inside the browser: evaluate gets their sources as one script. */
function parentIndex(el: Element): number {
  return el.parentElement === null ? 1 : Array.from(el.parentElement.children).indexOf(el) + 1;
}

function pathOf(el: Element, depth: number): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node !== null && parts.length < depth && node.tagName.toLowerCase() !== 'body') {
    parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${parentIndex(node)})`);
    node = node.parentElement;
  }
  return parts.join(' > ');
}

export interface FoldElement {
  readonly parentElement: FoldElement | null;
  matches(selector: string): boolean;
}

export interface TagElement {
  readonly tagName: string;
  getAttribute(qualifiedName: string): string | null;
}

/* Chrome keeps the content of a closed <details> laid out for its own search on the page,
 so those boxes lie where the text below the fold stands. The caption is a real box, and so is
 everything inside it: a link or a heading in the caption is visible and keeps the gap rule. */
export function inClosedFold(el: FoldElement): boolean {
  // A summary is exempt only for its own details. A closed outer fold still hides it.
  let child = el;
  while (child.parentElement !== null) {
    const parent = child.parentElement;
    if (parent.matches('details:not([open])') && !child.matches('summary:first-of-type'))
      return true;
    child = parent;
  }
  return false;
}

// A fully clipped subtree still has layout boxes, for example accessible table headers.
function fullyClipped(el: Element): boolean {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (window.getComputedStyle(node).clipPath === 'inset(50%)') return true;
  }
  return false;
}

function isVisible(el: Element): boolean {
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  if (inClosedFold(el) || fullyClipped(el)) return false;
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

function oneLine(el: Element, limit: number): string {
  const text = el.textContent.replace(/\s+/gu, ' ').trim();
  return text.length > limit ? `${text.slice(0, limit)}...` : text;
}

function boxOf(el: Element): Rect {
  const box = el.getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: box.height };
}

export function isBlockTag(el: TagElement): boolean {
  const names = 'section form table pre details nav ul ol fieldset header main'.split(' ');
  // An SVG element has className as an object, never a string: only the class attribute is read.
  return (
    names.includes(el.tagName.toLowerCase()) || (el.getAttribute('class') ?? '').includes('card')
  );
}

/* Every box of a pinned element belongs to its zone, named by the path of the pinned element.
 The collector measures at scroll 0, so a bar stuck over text by scrolling is not measured. */
function pinnedBox(el: Element): Element | null {
  let node: Element | null = el;
  while (node !== null && node.tagName.toLowerCase() !== 'body') {
    const position = window.getComputedStyle(node).position;
    if (position === 'fixed' || position === 'sticky') return node;
    node = node.parentElement;
  }
  return null;
}

function spansPage(el: Element): boolean {
  const box = el.getBoundingClientRect();
  const page = document.body.getBoundingClientRect();
  return (
    Math.round(box.left) <= Math.round(page.left) && Math.round(box.right) >= Math.round(page.right)
  );
}

function pinnedZone(el: Element, homeDepth: number): Pick<GapItem, 'home' | 'bar'> {
  const pinned = pinnedBox(el);
  return pinned === null
    ? { home: null, bar: false }
    : { home: pathOf(pinned, homeDepth), bar: spansPage(pinned) };
}

function scrollParents(el: Element, containers: Map<Element, number>): number[] {
  const parents: number[] = [];
  for (let node = el.parentElement; node; node = node.parentElement) {
    const index = containers.get(node);
    if (index !== undefined) parents.push(index);
  }
  return parents;
}

function scrollContainers(nodes: Element[]): Map<Element, number> {
  const containers = new Map<Element, number>();
  nodes.forEach((node, index) => {
    const style = window.getComputedStyle(node);
    if (
      (['auto', 'scroll'].includes(style.overflowY) && node.scrollHeight > node.clientHeight) ||
      (['auto', 'scroll'].includes(style.overflowX) && node.scrollWidth > node.clientWidth)
    )
      containers.set(node, index);
  });
  return containers;
}

// A scrolling wrapper can be a plain div outside the set of measured controls.
function scrollsHorizontally(node: Element): boolean {
  return (
    node.scrollWidth > node.clientWidth &&
    ['auto', 'scroll'].includes(window.getComputedStyle(node).overflowX)
  );
}

function horizontalFrame(el: Element, frames: Map<Element, number>): GapItem['horizontalFrame'] {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (scrollsHorizontally(node)) {
      const id = frames.get(node) ?? frames.size;
      frames.set(node, id);
      return { id, rect: boxOf(node) };
    }
  }
  return undefined;
}

function resetMotion(): void {
  // A pinned bar overlaps the text below it only while the page is scrolled: measuring at scroll 0
  // puts every box back into the flow, where the gap rule says what the person sees at the top.
  window.scrollTo(0, 0);
  // The site lifts blocks below the fold 8 px with a `data-motion` pre-state (course-motion.ts)
  // and only lowers them on scroll: a page the checker never scrolled would be measured crooked.
  document.documentElement.setAttribute('data-no-motion', '');
  for (const node of Array.from(document.querySelectorAll('[data-motion]')))
    node.removeAttribute('data-motion');
}

function textRuns(el: Element): Rect[] {
  const runs: Rect[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) {
      range.selectNodeContents(node);
      const boxes = Array.from(range.getClientRects());
      runs.push(...boxes.map(({ x, y, width, height }) => ({ x, y, width, height })));
    }
  }
  return runs.filter((r) => r.width > 0 && r.height > 0);
}

function cellText(el: Element, nodes: Element[]): GapItem['cell'] {
  const cell = el.matches('td,th,a[href]') ? el.closest('td,th') : null;
  if (!cell) return undefined;
  const table = cell.closest('table');
  const id = table ? nodes.indexOf(table) : -1;
  if (id < 0) return undefined;
  return { owner: nodes.indexOf(cell), table: id, runs: textRuns(el) };
}

function collectVisible(config: CollectConfig): PageData {
  resetMotion();
  const found =
    'a[href],button,input,select,textarea,img,h1,h2,h3,h4,p,li,td,th,label,pre,details,' +
    '[role=tab],[role=button],section,form,table,nav,[class*=card]';
  const nodes = Array.from(document.querySelectorAll(found)).filter(isVisible);
  const containers = scrollContainers(nodes);
  const frames = new Map<Element, number>();
  return {
    width: window.innerWidth,
    items: nodes.map((el, nodeIndex) => ({
      nodeIndex,
      cell: cellText(el, nodes),
      horizontalFrame: horizontalFrame(el, frames),
      scrollParents: scrollParents(el, containers),
      selector: pathOf(el, config.depth),
      text: oneLine(el, config.textLimit),
      rect: boxOf(el),
      blockTag: isBlockTag(el),
      inline: window.getComputedStyle(el).display === 'inline',
      ...pinnedZone(el, config.homeDepth),
      exceptions: config.exceptions.filter((one) => el.matches(one)),
    })),
  };
}

function pageScript(config: CollectConfig): string {
  const sources = [
    parentIndex,
    pathOf,
    inClosedFold,
    fullyClipped,
    isVisible,
    oneLine,
    boxOf,
    isBlockTag,
    pinnedBox,
    spansPage,
    pinnedZone,
    scrollParents,
    scrollContainers,
    scrollsHorizontally,
    horizontalFrame,
    resetMotion,
    textRuns,
    cellText,
    collectVisible,
  ];
  const body = sources.map((one) => one.toString()).join(';');
  return `(() => {${body};return collectVisible(${JSON.stringify(config)});})()`;
}

const right = (rect: Rect): number => rect.x + rect.width;
const bottom = (rect: Rect): number => rect.y + rect.height;

function contains(outer: Rect, inner: Rect): boolean {
  return (
    outer.x <= inner.x + EPSILON &&
    outer.y <= inner.y + EPSILON &&
    right(outer) >= right(inner) - EPSILON &&
    bottom(outer) >= bottom(inner) - EPSILON
  );
}

type Distance = { readonly kind: 'gap' | 'overlap'; readonly px: number } | null;

function distanceBetween(a: Rect, b: Rect): Distance {
  const x = Math.max(a.x, b.x) - Math.min(right(a), right(b));
  const y = Math.max(a.y, b.y) - Math.min(bottom(a), bottom(b));
  if (x < -EPSILON && y < -EPSILON) return { kind: 'overlap', px: Math.min(-x, -y) };
  if (y < EPSILON) return { kind: 'gap', px: Math.max(x, 0) };
  if (x < EPSILON) return { kind: 'gap', px: Math.max(y, 0) };
  return null;
}

function isBlock(item: GapItem, all: readonly GapItem[]): boolean {
  return item.blockTag || all.some((other) => other !== item && contains(item.rect, other.rect));
}

interface Ctx {
  readonly width: number;
  readonly blocks: ReadonlySet<GapItem>;
  readonly used: Set<string>;
}

const label = (item: GapItem): string => `"${item.selector}" ["${item.text}"]`;

function describePair(input: {
  readonly a: GapItem;
  readonly b: GapItem;
  readonly close: NonNullable<Distance>;
  readonly min: number;
  readonly ctx: Ctx;
}): string {
  const px = Math.round(input.close.px * PX_PRECISION) / PX_PRECISION;
  const what =
    input.close.kind === 'overlap' ? `overlap ${px} px` : `${px} px, min ${input.min} px`;
  return `[${input.ctx.width} px] ${label(input.a)} and ${label(input.b)}: ${what}`;
}

/** Two pinned boxes, neither of which holds the other. */
const separateZones = (a: GapItem, b: GapItem): boolean =>
  a.home !== null &&
  b.home !== null &&
  a.home !== b.home &&
  !a.home.startsWith(`${b.home} > `) &&
  !b.home.startsWith(`${a.home} > `);

/* Header bars stand one under another, so they and their controls may touch. Any other pair
 keeps the gap: elements of one bar, a side column and a bar, a pinned box and the page flow. */
const skipPair = (a: GapItem, b: GapItem): boolean =>
  (a.nodeIndex !== undefined && b.scrollParents?.includes(a.nodeIndex) === true) ||
  (b.nodeIndex !== undefined && a.scrollParents?.includes(b.nodeIndex) === true) ||
  (a.inline && b.inline) ||
  (separateZones(a, b) && a.bar && b.bar) ||
  contains(a.rect, b.rect) ||
  contains(b.rect, a.rect);

const minFor = (a: GapItem, b: GapItem, ctx: Ctx): number =>
  ctx.blocks.has(a) && ctx.blocks.has(b) ? MIN_BLOCK_GAP : MIN_GAP;

/* An exception names one control whose parts touch, so both elements must match it. */
function markClosed(a: GapItem, b: GapItem, ctx: Ctx): boolean {
  const shared = a.exceptions.filter((one) => b.exceptions.includes(one));
  for (const selector of shared) ctx.used.add(selector);
  return shared.length > 0;
}

function excused([a, b]: readonly [GapItem, GapItem], touch: boolean, ctx: Ctx): boolean {
  // One pinned zone over another hides a control, so even a box inside a box is an error here.
  if (!touch && separateZones(a, b)) return false;
  // An exception explains a touch; it never excuses one box over another.
  return skipPair(a, b) || (touch && markClosed(a, b, ctx));
}

// Use the visible interval across frames, keeping the full row for pairs inside one frame.
function visibleAcrossFrames(item: GapItem, other: GapItem): GapItem | null {
  const frame = item.horizontalFrame;
  if (!frame || frame.id === other.horizontalFrame?.id) return item;
  const x = Math.max(item.rect.x, frame.rect.x);
  const width = Math.min(right(item.rect), right(frame.rect)) - x;
  if (width <= 0) return null;
  return { ...item, rect: { ...item.rect, x, width } };
}

// A cell and a link in another cell share the text rule. Two controls keep their own spacing.
const useBoxGap = (a: GapItem, b: GapItem): boolean =>
  a.cell?.owner === b.cell?.owner ||
  (a.cell?.owner !== a.nodeIndex && b.cell?.owner !== b.nodeIndex);

function cellIssues(a: GapItem, b: GapItem, ctx: Ctx): string[] | undefined {
  if (!a.cell || a.cell.table !== b.cell?.table) return undefined;
  if (useBoxGap(a, b)) return undefined;
  const rightRuns = b.cell.runs;
  for (const left of a.cell.runs) {
    const close = rightRuns
      .map((run) => distanceBetween(left, run))
      .find((d) => d && (d.kind === 'overlap' || d.px < MIN_GAP));
    if (close) return [describePair({ a, b, close, min: MIN_GAP, ctx })];
  }
  return [];
}

function pairIssues(first: GapItem, second: GapItem, ctx: Ctx): string[] {
  const cells = cellIssues(first, second, ctx);
  if (cells) return cells;
  const a = visibleAcrossFrames(first, second);
  const b = visibleAcrossFrames(second, first);
  if (!a || !b) return [];
  const close = distanceBetween(a.rect, b.rect);
  const min = minFor(first, second, ctx);
  if (close === null || (close.kind === 'gap' && close.px >= min)) return [];
  return excused([a, b], close.kind === 'gap', ctx)
    ? []
    : [describePair({ a, b, close, min, ctx })];
}

const noReason = (one: GapException): string => `exception "${one.selector}" has no reason`;

/** Gaps of one screen; an exception that closed no issue is itself an issue. */
export function gapIssues(data: PageData, exceptions: readonly GapException[]): string[] {
  const ctx: Ctx = {
    width: data.width,
    blocks: new Set(data.items.filter((item) => isBlock(item, data.items))),
    used: new Set(),
  };
  const pairs = data.items.flatMap((first, index) =>
    data.items.slice(index + 1).map((second) => pairIssues(first, second, ctx)),
  );
  const silent = exceptions.filter((one) => !ctx.used.has(one.selector));
  return [
    ...exceptions.filter((one) => one.reason.trim() === '').map(noReason),
    ...silent.map((one) => `[${data.width} px] exception "${one.selector}" closes nothing`),
    ...pairs.flat(),
  ];
}

/** Gaps at the current viewport; the caller sizes the page. */
export async function checkGaps(
  page: GapPage,
  exceptions: readonly GapException[] = [],
): Promise<string[]> {
  const script = pageScript({
    exceptions: exceptions.map((one) => one.selector),
    textLimit: TEXT_LIMIT,
    depth: PATH_DEPTH,
    homeDepth: HOME_DEPTH,
  });
  const answer = await page.evaluate(script);
  if (!isPageData(answer)) throw new Error('the gap script answered no page data');
  return gapIssues(answer, exceptions);
}

/** Gaps at 360, 768, 1440 and 360 with documentElement font size 160 %. */
export async function checkLayoutGaps(
  page: GapPage,
  exceptions: readonly GapException[] = [],
): Promise<string[]> {
  const found: string[] = [];
  for (const screen of SCREENS) {
    await page.setViewportSize({ width: screen.width, height: VIEWPORT_HEIGHT });
    await page.evaluate(`document.documentElement.style.fontSize = "${screen.fontPercent}%"`);
    const note = screen.fontPercent === FONT_NORMAL ? '' : `, font ${screen.fontPercent}%`;
    const issues = await checkGaps(page, exceptions);
    found.push(...issues.map((one) => one.replace(' px]', ` px${note}]`)));
  }
  await page.evaluate('document.documentElement.style.fontSize = ""');
  return found;
}
