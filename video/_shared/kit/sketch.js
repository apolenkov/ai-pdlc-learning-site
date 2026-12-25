/* Kit.sketch(S, { name, x, y, w, at, dur, hold, parent }): a person sketch, drawn stroke by stroke.
   Load after kit.js and sketches.js (the order with kit.js does not matter: Kit is extended at any order).
   Deterministic: no Math.random, Date.now, fetch; animation only through S.tl.
   at: when the sketch starts drawing; dur: how long it draws (2.4); hold: how long it stays after (absent = stays) and then fades out. */
(function () {
  const gsap = window.gsap;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  // the drawing target: the scene root, a root child picked by selector, or the given element
  const parentOf = (S, p) => {
    if (!p) return S.root;
    if (typeof p === 'string') return S.root.querySelector(p);
    return p;
  };

  function sketch(S, o) {
    const src = window.SKETCHES && window.SKETCHES[o.name];
    if (!src)
      throw new Error(
        `Kit.sketch: нет скетча «${o.name}» (подключите kit/sketches.js; есть: ${Object.keys(window.SKETCHES || {}).join(', ') || 'ничего'})`,
      );
    const parent = parentOf(S, o.parent);
    const el = document.createElement('div');
    el.className = 'k-sketch';
    el.innerHTML = src;
    el.style.left = (o.x || 0) + 'px';
    el.style.top = (o.y || 0) + 'px';
    el.style.width = (o.w || 640) + 'px';
    parent.appendChild(el);

    const at = o.at || 0,
      dur = o.dur != null ? o.dur : 2.4;
    const strokes = [...el.querySelectorAll('.s')];
    gsap.set(el, { autoAlpha: 0 });
    gsap.set(strokes, { strokeDashoffset: 1 });
    S.tl.set(el, { autoAlpha: 1 }, at);

    // stroke time is proportional to its length, but no less than 14: short details have time to be seen
    const w = strokes.map((p) => Math.max(p.getTotalLength(), 14)),
      sum = w.reduce((a, b) => a + b, 0);
    let t = at;
    strokes.forEach((p, i) => {
      const d = (dur * w[i]) / sum;
      S.tl.to(p, { strokeDashoffset: 0, duration: d, ease: 'none' }, t);
      t += d;
    });

    const out = (when) =>
      S.tl.to(
        el,
        { autoAlpha: 0, duration: parseFloat(css('--k-dur-out')), ease: css('--k-ease-in') },
        when,
      );
    if (o.hold != null) out(at + dur + o.hold);
    return { el, svg: el.firstElementChild, end: at + dur, out };
  }

  if (window.Kit) window.Kit.sketch = sketch;
  else {
    // sketch.js is loaded before kit.js: kit.js assigns window.Kit wholesale, so we extend it at assignment time
    Object.defineProperty(window, 'Kit', {
      configurable: true,
      get: () => undefined,
      set(K) {
        Object.defineProperty(window, 'Kit', { value: K, writable: true, configurable: true });
        window.Kit.sketch = sketch;
      },
    });
  }
})();
