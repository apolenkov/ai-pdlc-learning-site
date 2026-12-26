import {
  escapeAttribute,
  htmlTokens,
  isClosingTag,
  tagName,
} from '../../../docs/pages/sdlc-development/guides/renderer/text/html-text.ts';

/*
 * The phone view of a course diagram. A wide SVG marked `data-narrow="steps"` (an order) or
 * `data-narrow="cards"` (no order) gets a list after it, made of the words of the picture itself:
 * nothing is written twice, and every language is translated once. The order of the list is the order
 * of the elements in the SVG.
 *
 * - a `<g>` with a `<rect>` and `<text>` is one card, together with everything inside it;
 * - `<text>` outside a card, such as the caption of an arrow, stands before the next card;
 * - `<text data-continues>` goes on with the line before it, as does a text at the same height;
 * - `<text data-returns="id">` is the caption of an arrow that leads to a card drawn earlier, the one with this
 *   id: the name of that card stands again after the caption.
 */
type SvgElement = Readonly<{ tag: string; children: (SvgElement | string)[] }>;
type Line = Readonly<{ html: string; name: boolean; file: boolean; x: number; y: number }>;
type Item = Readonly<{ captions: readonly SvgElement[]; card: string }>;

const RESULT_FILL = '#e3f0ea';
const TITLE_CLASS = 'course-figure__title';
const HEBREW = /\p{Script=Hebrew}/u;
/** The end of a part of a path or of a long name: `openspec/|changes/`, `BASE_|BRANCH`; a number such as 8/8 has none. */
const NAME_PART = /(?<=[\w;…-][/_])(?=[A-Za-z&…])/gu;

const attribute = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`, 'u').exec(tag)?.[1];
const isElement = (node: SvgElement | string): node is SvgElement => typeof node !== 'string';

const addToken = (open: SvgElement[], token: string): void => {
  if (isClosingTag(token)) {
    open.pop();
    return;
  }
  const node = tagName(token) === '' ? token : { tag: token, children: [] };
  open.at(-1)?.children.push(node);
  if (isElement(node) && !token.endsWith('/>')) open.push(node);
};

const parseSvg = (svg: string): SvgElement => {
  const root: SvgElement = { tag: '', children: [] };
  const open = [root];
  for (const token of htmlTokens(svg)) addToken(open, token);
  return root;
};

const descendants = (node: SvgElement, name: string): SvgElement[] =>
  node.children
    .filter(isElement)
    .flatMap((child) => [
      ...(tagName(child.tag) === name ? [child] : []),
      ...descendants(child, name),
    ]);

/** Texts of a label; each keeps its own element, as the translation of a page goes text by text. */
const words = (node: SvgElement): string[] =>
  node.children.flatMap((child) =>
    isElement(child) ? words(child) : [child.trim().replace(NAME_PART, '<wbr>')].filter(Boolean),
  );
/** A line with Hebrew goes from right to left, also when it is made of parts or starts with a file name. */
const wrap = (tag: 'span' | 'strong', body: string, depth = 0): string =>
  `<${tag}${depth > 0 ? ` data-depth="${depth}"` : ''}${HEBREW.test(body) ? ' dir="rtl"' : ''}>${body}</${tag}>`;
const spans = (texts: readonly string[]): string =>
  texts.length === 1 ? texts.join('') : texts.map((text) => wrap('span', text)).join(' ');

const lineOf = (text: SvgElement): Line => {
  if (attribute(text.tag, 'transform') !== undefined)
    throw new Error(`Turn the group around a label, not the label itself: ${text.tag}`);
  const kind = attribute(text.tag, 'class') ?? '';
  const file = kind.includes('course-figure__file');
  return {
    html: file ? `<code>${words(text).join(' ')}</code>` : spans(words(text)),
    name: kind.includes(TITLE_CLASS),
    file,
    x: Number(attribute(text.tag, 'x')),
    y: Number(attribute(text.tag, 'y')),
  };
};

const continuesLine = ({ tag }: SvgElement): boolean => /\sdata-continues\b/u.test(tag);

/** Lines of a card; a line may have several parts: a file and the note beside it, a wrapped sentence. */
const rowsOf = (texts: readonly SvgElement[]): Line[][] => {
  const rows: Line[][] = [];
  for (const text of texts) {
    const line = lineOf(text);
    const last = rows.at(-1);
    if (last && (continuesLine(text) || last[0]?.y === line.y)) last.push(line);
    else rows.push([line]);
  }
  return rows;
};

const rowMarkup = (row: readonly Line[], fileColumns: readonly number[]): string => {
  const [first] = row;
  if (!first) return '';
  const body =
    row.length === 1
      ? first.html
      : row.map(({ html, file }) => (file ? html : wrap('span', html))).join(' ');
  if (first.name) return wrap('strong', body);
  // A file inside a folder is drawn further from the edge.
  return wrap('span', body, first.file ? fileColumns.indexOf(first.x) : 0);
};

const rowsMarkup = (texts: readonly SvgElement[]): string => {
  const rows = rowsOf(texts);
  const files = rows.flatMap(([first]) => (first?.file ? [first.x] : []));
  const columns = [...new Set(files)].sort((a, b) => a - b);
  return rows.map((row) => rowMarkup(row, columns)).join('');
};

const cardMarkup = (card: SvgElement): string => {
  const body = rowsMarkup(descendants(card, 'text'));
  const isResult = descendants(card, 'rect').some(
    ({ tag }) => attribute(tag, 'fill') === RESULT_FILL,
  );
  const css = `course-figure__card${isResult ? ' course-figure__card--result' : ''}`;
  if (attribute(card.tag, 'data-pick') === undefined) return `<div class="${css}">${body}</div>`;
  const control = ['data-pick', 'aria-controls', 'aria-pressed']
    .map((name) => ` ${name}="${attribute(card.tag, name) ?? ''}"`)
    .join('');
  return `<button class="${css}" type="button"${control}>${body}</button>`;
};

const isCard = (node: SvgElement): boolean =>
  tagName(node.tag) === 'g' &&
  descendants(node, 'rect').length > 0 &&
  descendants(node, 'text').length > 0;

const returnId = (captions: readonly SvgElement[]): string | undefined =>
  captions.map(({ tag }) => attribute(tag, 'data-returns')).find(Boolean);

/** The card an arrow goes back to is far above in the list, so its name stands again after the caption. */
const returnMarkup = (root: SvgElement, captions: readonly SvgElement[]): string => {
  const id = returnId(captions);
  if (id === undefined) return '';
  const target = descendants(root, 'g').find(({ tag }) => attribute(tag, 'id') === id);
  if (!target) throw new Error(`An arrow returns to a card that does not exist: ${id}`);
  const name = descendants(target, 'text').filter(({ tag }) => tag.includes(TITLE_CLASS));
  return `<div class="course-figure__card course-figure__card--return">${rowsMarkup(name)}</div>`;
};

/** Cards in the order of the picture, each with the captions that stand before it. */
const itemsOf = (root: SvgElement): Item[] => {
  const items: Item[] = [];
  let captions: SvgElement[] = [];
  const close = (card: string): void => {
    items.push({ captions, card });
    captions = [];
  };
  // An arrow back is a step of its own: what is drawn after it belongs to the next one.
  const closeReturn = (): void => {
    if (returnId(captions) !== undefined) close(returnMarkup(root, captions));
  };
  const visit = (node: SvgElement): void => {
    if (isCard(node)) {
      closeReturn();
      close(cardMarkup(node));
    } else if (tagName(node.tag) === 'text') {
      if (!continuesLine(node)) closeReturn();
      captions.push(node);
    } else {
      node.children.filter(isElement).forEach(visit);
    }
  };
  visit(root);
  if (captions.length > 0) close(returnMarkup(root, captions));
  return items;
};

const flowMarkup = (svg: string, kind: string, titleId: string): string => {
  const items = itemsOf(parseSvg(svg));
  if (!items.some(({ card }) => card)) throw new Error(`The diagram ${titleId} has no cards`);
  if (kind === 'steps' && !items.at(-1)?.card)
    throw new Error(`The last arrow of ${titleId} leads nowhere: add data-returns`);
  const list = kind === 'steps' ? 'ol' : 'ul';
  const rows = items.map(
    ({ captions, card }) =>
      `<li>${captions.length > 0 ? `<div class="course-figure__caption">${rowsMarkup(captions)}</div>` : ''}${card}</li>`,
  );
  // Safari drops the role of a list without markers.
  return `<${list} class="course-figure__flow" id="${escapeAttribute(titleId)}-flow" role="list" aria-labelledby="${escapeAttribute(titleId)}">${rows.join('')}</${list}>`;
};

const MARKED = /<svg\b[^>]*\sdata-narrow="(?:steps|cards)"[^>]*>[\s\S]*?<\/svg>(?:\s*<\/div>)?/gu;

const withFlow = (picture: string): string => {
  const tag = htmlTokens(picture)[0] ?? '';
  const titleId = attribute(tag, 'aria-labelledby')?.split(' ')[0];
  if (!titleId || !picture.endsWith('</div>'))
    throw new Error(`A diagram needs a title and its own viewport: ${tag}`);
  // The list is the full text of the picture for a screen reader, on a wide screen too.
  const described =
    attribute(tag, 'role') === 'img'
      ? picture.replace(/>/u, () => ` aria-describedby="${escapeAttribute(titleId)}-flow">`)
      : picture;
  const svg = picture.replace(/\s*<\/div>$/u, '');
  return described + flowMarkup(svg, attribute(tag, 'data-narrow') ?? '', titleId);
};

/** Put the phone view after every marked diagram of a page; an unmarked one stays as it is. */
export const addFigureFlows = (html: string): string => html.replace(MARKED, withFlow);
