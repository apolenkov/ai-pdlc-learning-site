/** Process figure of the intent guides: rows of boxes, optional arrows inside a row. Markup follows the figures of stage-1.ts (course-figure--process, 1040-unit viewBox so 13 px text never renders smaller). */
/** A nested array is one sentence drawn on several lines: the phone view joins them again. */
interface FigureBox {
  title: string;
  lines: (string | string[])[];
}
interface FigureSpec {
  id: string;
  title: string;
  desc: string;
  caption: string;
  rows: FigureBox[][];
  arrows: boolean;
}

const WIDTH = 1040;
const MARGIN = 8;
const GAP = 44;
const NO_ARROW_GAP = 16;
const LINE = 22;
const BOX_BASE_HEIGHT = 52;
const BOX_TEXT_INSET = 16;
const TITLE_BASELINE = 30;
const TEXT_FIRST_BASELINE = 56;
const ROW_GAP = 16;
const CORNER_RADIUS = 12;
const ARROW_START_INSET = 6;
const ARROW_END_INSET = 12;

const escapeText = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const drawnLines = ({ lines }: FigureBox) =>
  lines.flatMap((sentence) =>
    [sentence].flat().map((text, part) => ({ text, continues: part > 0 })),
  );

/** Text lines of a box under its title; a continuation line is marked for the phone view. */
const boxText = (box: FigureBox, x: number, y: number): string =>
  drawnLines(box)
    .map(
      ({ text, continues }, at) =>
        `<text${continues ? ' data-continues' : ''} class="course-figure__small" x="${x + BOX_TEXT_INSET}" y="${y + TEXT_FIRST_BASELINE + at * LINE}">${escapeText(text)}</text>`,
    )
    .join('');

/** One arrow between neighbouring boxes of a row, drawn at the box mid-height. */
const boxArrow = (id: string, gap: number, span: Readonly<{ from: number; mid: number }>): string =>
  `<path d="M${span.from} ${span.mid}L${span.from + gap - ARROW_END_INSET} ${span.mid}" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#${id}-arrow)"/>`;

export const intentFigure = ({ id, title, desc, caption, rows, arrows }: FigureSpec): string => {
  const parts: string[] = [];
  let y = MARGIN;
  for (const row of rows) {
    const gap = arrows ? GAP : NO_ARROW_GAP;
    const width = (WIDTH - 2 * MARGIN - gap * (row.length - 1)) / row.length;
    const height = BOX_BASE_HEIGHT + LINE * Math.max(...row.map((box) => drawnLines(box).length));
    row.forEach((box, index) => {
      const x = MARGIN + index * (width + gap);
      parts.push(
        `<g><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${CORNER_RADIUS}" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="${x + BOX_TEXT_INSET}" y="${y + TITLE_BASELINE}">${escapeText(box.title)}</text>${boxText(box, x, y)}</g>`,
      );
      if (arrows && index < row.length - 1)
        parts.push(boxArrow(id, gap, { from: x + width + ARROW_START_INSET, mid: y + height / 2 }));
    });
    y += height + ROW_GAP;
  }
  const total = y - ROW_GAP + MARGIN;
  return `<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 ${WIDTH} ${total}" role="img" aria-labelledby="${id}-t ${id}-d" data-narrow="${arrows ? 'steps' : 'cards'}"><title id="${id}-t">${escapeText(title)}</title><desc id="${id}-d">${escapeText(desc)}</desc><defs><marker id="${id}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs>${parts.join('')}</svg></div><figcaption>${escapeText(caption)}</figcaption></figure>`;
};
