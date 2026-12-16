// Bottom probe for `scene.ts check`: injects invisible "x" text at the bottom edge of every visible "box" (background, frame, overflow clip),
// and the built-in hyperframes --caption-zone check catches it when the box bottom is below SAFE_BOTTOM. Component classes are not listed.
// Not checked: inline elements, small ones (< 24×40 px: lines, dots, scales), elements inside a clipping ancestor (the ancestor constrains them), replaced ones (img/video/svg),
// anything with data-layout-allow-caption-zone on the element or an ancestor (subtitles). Mark intentional overruns with data-layout-allow-caption-zone plus a reason.
// Runs in the page: scene.ts strips types before injecting the probe into index.html.
(function () {
  type Probed = HTMLElement & { __bb?: number };
  const SKIP =
    /^(SCRIPT|STYLE|LINK|META|TITLE|HEAD|HTML|BODY|SOURCE|TRACK|AUDIO|VIDEO|IMG|SVG|CANVAS|BR|PATH|G|CIRCLE|RECT|LINE|POLYLINE|POLYGON|USE|DEFS)$/i;
  const box = (e: HTMLElement, cs: CSSStyleDeclaration) => {
    const bg = cs.backgroundColor.match(/[\d.]+/g);
    if (bg && (bg.length < 4 || parseFloat(bg[3]!) > 0.03)) return true;
    if (cs.backgroundImage !== 'none') return true;
    if ((cs.overflowX !== 'visible' || cs.overflowY !== 'visible') && e.offsetHeight < 900)
      return true;
    return (['Top', 'Right', 'Bottom', 'Left'] as const).some(
      (s) =>
        parseFloat(cs[`border${s}Width`]) > 0 && !/rgba?\([^)]*,\s*0\)/.test(cs[`border${s}Color`]),
    );
  };
  const clipped = (e: HTMLElement) => {
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const c = getComputedStyle(a);
      if ((c.overflowX !== 'visible' || c.overflowY !== 'visible') && a.offsetHeight < 900)
        return true;
    }
    return false;
  };
  const add = (e: Probed) => {
    if (
      e.__bb ||
      SKIP.test(e.tagName) ||
      e.closest('svg') ||
      e.classList.contains('bb-probe') ||
      e.closest('[data-layout-allow-caption-zone]')
    )
      return;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.display === 'inline' || cs.display === 'contents') return;
    if (
      e.offsetHeight >= 900 ||
      e.offsetHeight < 24 ||
      e.offsetWidth < 40 ||
      !box(e, cs) ||
      clipped(e)
    )
      return;
    e.__bb = 1;
    if (cs.position === 'static') e.style.position = 'relative';
    const p = document.createElement('span');
    p.className = 'bb-probe';
    p.setAttribute('data-layout-allow-occlusion', '');
    p.textContent = 'x';
    p.style.cssText =
      'position:absolute;left:12px;bottom:2px;font:14px/14px sans-serif;color:rgba(255,255,255,.3);pointer-events:none';
    e.appendChild(p);
  };
  let q = false;
  const run = () => {
    q = false;
    if (document.body) document.body.querySelectorAll<Probed>('*').forEach(add);
  };
  const sched = () => {
    if (!q) {
      q = true;
      requestAnimationFrame(run);
    }
  };
  sched();
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
})();
