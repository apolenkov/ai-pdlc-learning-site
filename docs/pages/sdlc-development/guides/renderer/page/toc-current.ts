type TocEntry = Readonly<{ link: HTMLAnchorElement; target: HTMLElement }>;

/** The section whose top has passed this height is the one being read: just below the menu bars. */
const READING_LINE_PX = 220;
/** Room kept between the current link and the edge of the scrolling list. */
const LIST_MARGIN_PX = 8;

const entriesOf = (toc: HTMLElement): TocEntry[] =>
  [...toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].flatMap((link) => {
    const target = toc.ownerDocument.getElementById(link.hash.slice(1));
    return target ? [{ link, target }] : [];
  });

const keepVisible = (toc: HTMLElement, link: HTMLAnchorElement): void => {
  const list = toc.getBoundingClientRect();
  const row = link.getBoundingClientRect();
  if (row.width === 0) return;
  const heading = Number.parseFloat(getComputedStyle(toc).scrollPaddingTop) || 0;
  const above = list.top + heading + LIST_MARGIN_PX - row.top;
  const below = row.bottom - (list.bottom - LIST_MARGIN_PX);
  if (above > 0) Object.assign(toc, { scrollTop: toc.scrollTop - above });
  else if (below > 0) Object.assign(toc, { scrollTop: toc.scrollTop + below });
};

const isPageEnd = ({ documentElement: root }: Document): boolean =>
  root.scrollTop > 0 && root.scrollTop + root.clientHeight >= root.scrollHeight - 1;

/** The last section can be too short to reach the reading line, so the end of the page selects it. */
const currentOf = (doc: Document, entries: readonly TocEntry[]): TocEntry | undefined =>
  isPageEnd(doc)
    ? entries.at(-1)
    : (entries
        .filter(({ target }) => target.getBoundingClientRect().top <= READING_LINE_PX)
        .at(-1) ?? entries[0]);

const SECTION_EVENT = 'course-route:section';

const announceSection = (toc: HTMLElement, link: HTMLAnchorElement): void => {
  const anchor = link.hash.slice(1);
  if (toc.getAttribute('data-current-section') === anchor) return;
  toc.setAttribute('data-current-section', anchor);
  toc.ownerDocument.dispatchEvent(new CustomEvent(SECTION_EVENT));
};

const markCurrent = (toc: HTMLElement, entries: readonly TocEntry[]): void => {
  const current = currentOf(toc.ownerDocument, entries);
  for (const entry of entries) {
    if (entry === current) entry.link.setAttribute('aria-current', 'location');
    else entry.link.removeAttribute('aria-current');
  }
  if (!current) return;
  keepVisible(toc, current.link);
  announceSection(toc, current.link);
};

/** Marks the section being read in the lesson contents and closes the popover after a choice. */
export const mountTocCurrent = (doc: Document): void => {
  const toc = doc.getElementById('step-toc');
  if (!toc) return;
  const entries = entriesOf(toc);
  let frame = 0;
  const schedule = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      markCurrent(toc, entries);
    });
  };
  toc.addEventListener('toggle', schedule);
  toc.addEventListener('click', ({ target }) => {
    const chosen = target instanceof Element && target.closest('a');
    if (chosen && toc.matches(':popover-open')) toc.hidePopover();
  });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  markCurrent(toc, entries);
};
