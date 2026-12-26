import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { steps as factorySteps } from '../../../../docs/pages/sdlc-development/guides/content/stage-sdd/stage-sdd-steps-factory.ts';
import { withoutTags } from '../../../lib/html-text.ts';
import { readPageSource } from '../../build/pages/page-parts.ts';

// SVG text never wraps, so every label of a course diagram must fit its card by its own geometry.
// Inter advance per glyph in em, measured on the built pages: letters 0.50-0.58, digits 0.6, spaces and punctuation 0.28.
const NARROW = /[\s.,;:·\-()«»"'/!?]/u;
interface GlyphEm {
  letter: number;
  digit: number;
}

/** The share of one em a single glyph takes. */
const glyphShare = (char: string, em: GlyphEm): number => {
  if (NARROW.test(char)) return 0.28;
  return /\d/u.test(char) ? em.digit : em.letter;
};

const estimate = (text: string, size: number, em: GlyphEm): number =>
  Array.from(text).reduce((sum, char) => sum + glyphShare(char, em), 0) * size;
const EM = {
  regular: { letter: 0.55, digit: 0.6 },
  bold: { letter: 0.62, digit: 0.65 },
  mono: { letter: 0.62, digit: 0.62 },
};

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const attr = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`, 'u').exec(tag)?.[1];
const plain = (html: string): string =>
  withoutTags(html)
    .replace(/\\u00a0|&nbsp;/gu, ' ')
    .replace(/&amp;/gu, '&')
    .trim();

/** Size of the small lines of a wide diagram; a long row draws them larger. */
const SMALL = 13;
const SMALL_OF_LONG = 14;
/** `small` is given for a wide diagram only. */
const fontSize = (small: number | undefined, cls: string, style: string): number | undefined => {
  const inline = /font-size:\s*(\d+)px/u.exec(style)?.[1];
  if (inline) return Number(inline);
  if (small === undefined) return 16;
  if (cls.includes('course-figure__title')) return 16;
  return /course-figure__(?:small|quiet)/u.test(cls) ? small : undefined;
};

/** The font family of a label: file names are mono, titles and arrow labels are bold. */
const emOf = (cls: string): GlyphEm => {
  if (cls.includes('course-figure__file')) return EM.mono;
  return /course-figure__title|arrow-label/u.test(cls) ? EM.bold : EM.regular;
};

interface Fit {
  readonly boxes: readonly Box[];
  readonly wide: boolean;
  readonly small: number;
}

/** One `<text>` label of a diagram with its estimated font size and start point. */
interface Label {
  readonly open: string;
  readonly text: string;
  readonly em: GlyphEm;
  readonly size: number | undefined;
  readonly x: number;
  readonly y: number;
}

const parseLabel = (raw: readonly [open: string, body: string], fit: Fit): Label => {
  const [open, body] = raw;
  const cls = attr(open, 'class') ?? '';
  return {
    open,
    text: plain(body),
    em: emOf(cls),
    size: fontSize(fit.wide ? fit.small : undefined, cls, attr(open, 'style') ?? ''),
    x: Number(attr(open, 'x')),
    y: Number(attr(open, 'y')),
  };
};

/** Labels the estimate applies to: a font size, a numeric start, no anchor, no template hole. */
const measurable = (label: Label): boolean =>
  Boolean(label.size) &&
  !Number.isNaN(label.x) &&
  !Number.isNaN(label.y) &&
  !label.open.includes('text-anchor') &&
  !label.text.includes('${');

/** The smallest painted card that holds the label's start. */
const cardAt = (label: Label, boxes: readonly Box[]): Box | undefined =>
  boxes
    .filter((b) => label.x > b.x && label.x < b.x + b.w && label.y > b.y && label.y < b.y + b.h)
    .sort((a, b) => a.w * a.h - b.w * b.h)[0];

/** True when the estimated text ends past the right edge of the card. */
const sticksOut = (label: Label, card: Box): boolean =>
  label.x + estimate(label.text, label.size ?? 0, label.em) > card.x + card.w;

/** One `<text>` label of a diagram: the text when its estimate sticks out of the smallest card at its start. */
const labelOverflow = (raw: readonly [open: string, body: string], fit: Fit): string | null => {
  const label = parseLabel(raw, fit);
  if (!measurable(label)) return null;
  const card = cardAt(label, fit.boxes);
  return card && sticksOut(label, card) ? label.text : null;
};

/** Labels whose estimated text sticks out of the smallest card that holds their start. */
export const findOverflows = (svg: string, wide: boolean, small = SMALL): string[] => {
  const boxes: Box[] = [...svg.matchAll(/<rect\b[^>]*>/gu)].map(([tag]) => ({
    x: Number(attr(tag, 'x') ?? 0),
    y: Number(attr(tag, 'y') ?? 0),
    w: Number(attr(tag, 'width') ?? 0),
    h: Number(attr(tag, 'height') ?? 0),
  }));
  const fit: Fit = { boxes, wide, small };
  // The regular expression makes both groups match, so these defaults stay out of reach.
  const labels = [...svg.matchAll(/(<text\b[^>]*>)(.*?)<\/text>/gu)]
    .map(([, open = '', body = '']) => [open, body] as const)
    .map((label) => labelOverflow(label, fit));
  return labels.filter((text): text is string => text !== null);
};

const root = new URL('../../../../docs/pages/sdlc-development/guides/', import.meta.url);
const sources = [
  ...(await readdir(new URL('content/', root), { recursive: true }))
    .filter((name) => name.endsWith('.ts'))
    .map((name) => `content/${name}`),
  ...(await readdir(root)).filter((name) => name.endsWith('.html')),
];
type Figure = Readonly<{ file: string; svg: string; wide: boolean; small: number }>;
const sourceOf = async (file: string): Promise<string> =>
  file.endsWith('.html')
    ? readPageSource(fileURLToPath(new URL(file, root)))
    : readFile(new URL(file, root), 'utf8');

/** The diagrams one source draws, with the figure flags around each `<svg>`. */
const figuresIn = (file: string, source: string): Figure[] =>
  [...source.matchAll(/<svg\b[^>]*>.*?<\/svg>/gsu)].map((match) => {
    const before = source.slice(0, match.index);
    const figure = before.lastIndexOf('<figure');
    const open = figure >= 0 && !before.slice(figure).includes('</figure>');
    return {
      file,
      svg: match[0],
      wide: open && /^<figure[^>]*course-figure--wide/u.test(before.slice(figure)),
      small:
        open && /^<figure[^>]*course-figure--long/u.test(before.slice(figure))
          ? SMALL_OF_LONG
          : SMALL,
    };
  });

const figures = async (): Promise<Figure[]> => {
  const files = await Promise.all(
    sources.map(async (file) => ({ file, source: await sourceOf(file) })),
  );
  return files.flatMap(({ file, source }) => figuresIn(file, source));
};

await test('every label of a course diagram fits its card, so a neighbour never hides its end', async () => {
  const all = await figures();
  assert.ok(all.length > 40, 'the diagrams are found');
  const bad = all.flatMap(({ file, svg, wide, small }) =>
    findOverflows(svg, wide, small).map((text) => `${file}: ${text}`),
  );
  assert.deepEqual(bad, []);
});

await test('the check sees a label that is wider than its card', () => {
  const card = (width: number): string =>
    `<svg><g><rect x="464" y="20" width="${width}" height="130"/>` +
    '<text class="course-figure__small" x="476" y="100">пишет владелец продукта</text></g></svg>';
  assert.deepEqual(findOverflows(card(150), true), ['пишет владелец продукта']);
  assert.deepEqual(findOverflows(card(196), true), []);
  assert.deepEqual(findOverflows(card(196), false), ['пишет владелец продукта']);
});

interface Shape {
  tag: string;
  attrs: string;
}

/** The last point of the path data, when the path ends with two numbers. */
const coordsOf = (d: string): readonly [number, number] | null => {
  const endpoint = /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/u.exec(d);
  return endpoint === null ? null : [Number(endpoint[1]), Number(endpoint[2])];
};

/** True when a painted rect of these attributes holds the point inside. */
const paintedRect = (attrs: string, x: number, y: number): boolean => {
  const tag = `<rect ${attrs}>`;
  if ((attr(tag, 'fill') ?? '') === 'none') return false;
  const rx = Number(attr(tag, 'x') ?? 0);
  const ry = Number(attr(tag, 'y') ?? 0);
  const rw = Number(attr(tag, 'width') ?? 0);
  const rh = Number(attr(tag, 'height') ?? 0);
  return x > rx && x < rx + rw && y > ry && y < ry + rh;
};

/** True when one of the later shapes paints over the point. */
const coveredLater = (later: readonly Shape[], x: number, y: number): boolean =>
  later.some((shape) => shape.tag === 'rect' && paintedRect(shape.attrs, x, y));

/** The path data of one arrowhead hidden under a later card, or nothing. */
const hiddenArrow = (attrs: string, later: readonly Shape[]): string[] => {
  const d = /\bd="([^"]*)"/u.exec(attrs)?.[1] ?? '';
  const coords = coordsOf(d);
  assert.ok(coords, d);
  return coveredLater(later, coords[0], coords[1]) ? [d] : [];
};

await test('factory arrowheads end on visible card edges rather than under later cards', () => {
  const step = factorySteps[0];
  if (!step?.figure) throw new Error('the factory diagram exists');
  const svg = /<svg\b[\s\S]*?<\/svg>/u.exec(step.figure.html)?.[0];
  assert.ok(svg, 'the factory diagram exists');
  // The regular expression makes both groups match, so these defaults stay out of reach.
  const shapes = [...svg.matchAll(/<(path|rect)\b([^>]*)>/gu)].map(([, tag = '', attrs = '']) => ({
    tag,
    attrs,
  }));
  const hidden: string[] = [];
  for (const [index, shape] of shapes.entries())
    if (shape.tag === 'path' && /\bmarker-end=/u.test(shape.attrs))
      hidden.push(...hiddenArrow(shape.attrs, shapes.slice(index + 1)));
  assert.deepEqual(hidden, []);
});
