// Home page menu: marks the area on screen — the map of stages or the reference — as the current one.
type Area = 'map' | 'reference';

/** The reader sees a section as current a little before it touches the fixed frame. */
const READING_GAP = 64;
/** The browser may stop a fraction of a pixel before the end of the page. */
const PAGE_END_GAP = 2;

type View = Readonly<{ frameBottom: number; referenceTop: number; left: number }>;

/** The reference is the last section: at the end of the page it is current even when it cannot reach the frame. */
export const areaInView = ({ frameBottom, referenceTop, left }: View): Area =>
  left <= PAGE_END_GAP || referenceTop <= frameBottom + READING_GAP ? 'reference' : 'map';

const mark = (nav: Element, area: Area): void => {
  for (const item of nav.querySelectorAll('[data-nav-item]'))
    if (item.getAttribute('data-nav-item') === area) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
};

const follow = (nav: Element, reference: Element): void => {
  const update = (): void => {
    const { scrollHeight } = document.documentElement;
    mark(
      nav,
      areaInView({
        frameBottom: nav.getBoundingClientRect().bottom,
        referenceTop: reference.getBoundingClientRect().top,
        left: scrollHeight - window.scrollY - window.innerHeight,
      }),
    );
  };
  let frame = 0;
  const schedule = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  };
  for (const event of ['scroll', 'resize', 'hashchange', 'load'])
    window.addEventListener(event, schedule, { passive: true });
  schedule();
};

if (typeof document !== 'undefined') {
  const nav = document.querySelector('[data-global-nav]');
  const reference = document.getElementById('help');
  if (nav && reference) follow(nav, reference);
}
