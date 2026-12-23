/* Shared by the scenes of this film: a page screenshot in a window, the camera over it and the rings on it. */
window.MapFilm = (() => {
  const WINDOW = { x: 60, y: 190, w: 1800, h: 632 };
  /** Kit.screen spends this much of the window on its frame and title bar. */
  const FRAME = 2;
  const TITLE_BAR = 42;
  /** Page pixels kept free around whatever the camera shows. */
  const MARGIN = 24;

  function scene(id, header = {}) {
    const S = Kit.scene(id);
    const { duration } = window.KIT_SCENES[id];
    if (duration - S.speechEnd < 1.4) throw new Error(`Scene ${id} ends too soon after the speech`);
    Kit.header(S, { duration, parts: [{ n: 1, blank: true, at: 0 }], ...header });
    return { S, t: S.t, duration };
  }

  /** The stage is there from the first frame, or replaces the previous one at the given time. */
  function stage(S, previous, at) {
    const next = S.stage();
    if (!previous) gsap.set(next, { autoAlpha: 1 });
    else {
      S.tl.to(previous, { autoAlpha: 0, duration: 0.3 }, at);
      S.tl.to(next, { autoAlpha: 1, duration: 0.3 }, at + 0.3);
    }
    return next;
  }

  function around(...frames) {
    const x = Math.min(...frames.map((f) => f.x));
    const y = Math.min(...frames.map((f) => f.y));
    const right = Math.max(...frames.map((f) => f.x + f.w));
    const bottom = Math.max(...frames.map((f) => f.y + f.h));
    return { x, y, w: right - x, h: bottom - y };
  }

  /** Camera position that shows the whole frame as large as the window allows. */
  function fit(size, box, frame) {
    const fullWidth = (box.w - FRAME) / size.w;
    const viewHeight = Math.min(size.h * fullWidth, box.h - TITLE_BAR) / fullWidth;
    const scale = Math.min(size.w / (frame.w + 2 * MARGIN), viewHeight / (frame.h + 2 * MARGIN));
    return { cx: frame.x + frame.w / 2, cy: frame.y + frame.h / 2, scale: Math.max(1, scale) };
  }

  /** moves: [{ at, show, over }], the first one is the opening view. */
  function page(S, parent, { name, alt, moves, box = WINDOW }) {
    const { size } = window.PAGE_SHOTS[name];
    const camera = moves.map(({ at = 0, show, over = 0 }) => ({
      t: at,
      ...fit(size, box, show),
      dur: over,
      ease: 'sine.inOut',
    }));
    const screen = Kit.screen(S, {
      parent,
      ...box,
      natural: size,
      src: `assets/page/${name}.png`,
      alt,
      camera,
    });
    screen.show(0, true);
    return screen;
  }

  /** A ring around a frame of the page; it goes away when the next one takes over. */
  function ring(S, screen, { frame, from, to }) {
    const el = document.createElement('div');
    const top = Math.max(0, frame.y - 6);
    el.style.cssText =
      'position:absolute;box-sizing:border-box;border:3px solid var(--k-accent);border-radius:8px;pointer-events:none';
    Object.assign(el.style, {
      left: `${frame.x - 8}px`,
      top: `${top}px`,
      width: `${frame.w + 16}px`,
      height: `${frame.y + frame.h + 6 - top}px`,
    });
    screen.layer.appendChild(el);
    gsap.set(el, { autoAlpha: 0 });
    S.tl.to(el, { autoAlpha: 1, duration: 0.4, ease: 'sine.out' }, from);
    if (to !== undefined) S.tl.to(el, { autoAlpha: 0, duration: 0.25 }, to);
  }

  /** Rings that follow each other, steps: [[frame, at], …]. */
  function rings(S, screen, { steps, end }) {
    steps.forEach(([frame, from], i) =>
      ring(S, screen, { frame, from, to: steps[i + 1]?.[1] ?? end }),
    );
  }

  return { scene, stage, around, page, ring, rings };
})();
