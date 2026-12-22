type TocEntry = Readonly<{ link: HTMLAnchorElement; target: HTMLElement }>;
type TocState = { frame: number };

const targetOf = (doc: Document, link: HTMLAnchorElement): HTMLElement | null => {
  const href = link.getAttribute('href') ?? '';
  if (!href.startsWith('#') || href.length < 2) return null;
  return doc.getElementById(decodeURIComponent(href.slice(1)));
};

const keepVisible = (toc: HTMLElement, link: HTMLAnchorElement): void => {
  if (toc.scrollHeight <= toc.clientHeight + 1) return;
  const tocBox = toc.getBoundingClientRect();
  const linkBox = link.getBoundingClientRect();
  if (linkBox.width === 0) return;
  const margin = 8;
  if (linkBox.top < tocBox.top + margin) toc.scrollTop -= tocBox.top + margin - linkBox.top;
  else if (linkBox.bottom > tocBox.bottom - margin)
    toc.scrollTop += linkBox.bottom - (tocBox.bottom - margin);
};

const pickCurrent = (entries: readonly TocEntry[], threshold: number): TocEntry | undefined =>
  entries.reduce<TocEntry | undefined>(
    (current, entry) => (entry.target.getBoundingClientRect().top <= threshold ? entry : current),
    entries[0],
  );

const markCurrent = (entries: readonly TocEntry[], current: TocEntry | undefined): void => {
  for (const entry of entries) {
    if (entry === current) entry.link.setAttribute('aria-current', 'location');
    else entry.link.removeAttribute('aria-current');
  }
};

export const mountTocCurrent = (doc: Document): void => {
  const toc = doc.getElementById('step-toc');
  const win = doc.defaultView;
  if (!toc || !win) return;
  const entries: TocEntry[] = [];
  for (const link of toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
    const target = targetOf(doc, link);
    if (target) entries.push({ link, target });
  }
  if (entries.length === 0) return;
  const state: TocState = { frame: 0 };
  const update = (): void => {
    state.frame = 0;
    // Scroll padding and long scroll margins keep a jumped section just below the header.
    const threshold = Math.min(300, Math.max(220, win.innerHeight * 0.28));
    const current = pickCurrent(entries, threshold);
    markCurrent(entries, current);
    if (current) keepVisible(toc, current.link);
  };
  const schedule = (): void => {
    if (state.frame) return;
    state.frame = win.requestAnimationFrame(update);
  };
  const observer = new IntersectionObserver(schedule, {
    rootMargin: '-15% 0px -60% 0px',
    threshold: 0,
  });
  for (const entry of entries) observer.observe(entry.target);
  toc.addEventListener('toggle', schedule);
  toc.addEventListener('click', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest('a') &&
      toc.matches(':popover-open')
    )
      toc.hidePopover();
  });
  win.addEventListener('resize', schedule);
  win.addEventListener('scroll', schedule, { passive: true });
  update();
};
