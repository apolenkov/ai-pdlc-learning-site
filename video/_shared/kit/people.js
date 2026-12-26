/* People and highlights for landing films. Deterministic, using S.tl only, without Math.random or Date.
   People.focus(S, items, starts, end, o) highlights the subject of the narration.
     items — group DOM elements (stages, tiles, rows).
     starts — start of each spoken line in ascending order (S.t("phrase")).
     end — end of the last line, after which the group returns to normal.
     o.color — "ok" (agent/meaning, default), "acc" (human decision) or a color array per item. o.dim sets brightness of other items (0.42).
   Keep a 4 px frame, fill and glow throughout [starts[i], starts[i+1]). Dim the others until the switch.
   People.robotIcon(px) uses a terminal window for the agent icon on the stage ribbon and agent labels (owner decision, Oct 17). */
window.People = (function () {
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const RGB = { ok: [60, 207, 145], acc: [255, 122, 89] };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  function focus(S, items, starts, end, o) {
    o = o || {};
    // Sort by narration time. An item can be an array to highlight a group together.
    const order = items.map((_, i) => i).sort((a, b) => starts[a] - starts[b]);
    const cols = Array.isArray(o.color) ? o.color : null;
    items = order.map((i) => (Array.isArray(items[i]) ? items[i] : [items[i]]));
    const colOf = order.map((i) => RGB[cols ? cols[i] : o.color || "ok"]);
    starts = order.map((i) => starts[i]);
    const dim = `brightness(${o.dim != null ? o.dim : 0.42}) saturate(0.7)`, norm = "brightness(1) saturate(1)";
    const zero = (c) => `0 0 0 0px ${rgba(c, 0)}, 0 0 0px ${rgba(c, 0)}`;
    const all = items.flat();
    const base = new Map(all.map((e) => {
      const bg = getComputedStyle(e).backgroundColor;
      return [e, /rgba\(.*,\s*0\)|transparent/.test(bg) ? "rgba(0,0,0,0)" : bg];
    }));
    all.forEach((e) => {
      const init = { filter: norm, boxShadow: zero(RGB.ok) };
      if (getComputedStyle(e).borderRadius === "0px") init.borderRadius = "24px"; // square outlines look harsh on bare blocks
      gsap.set(e, init);
    });
    const hl = (g, c, at) => g.forEach((e) => {
      const b = base.get(e);
      S.tl.to(e, { filter: norm, boxShadow: `0 0 0 4px ${rgba(c, 1)}, 0 0 36px ${rgba(c, 0.38)}`, backgroundColor: b === "rgba(0,0,0,0)" ? rgba(c, 0.14) : mix(b, c, 0.18), duration: 0.3, ease: "power2.out" }, at);
    });
    const off = (g, c, at) => g.forEach((e) => S.tl.to(e, { filter: dim, boxShadow: zero(c), backgroundColor: base.get(e), duration: 0.3, ease: "power2.inOut" }, at));
    all.forEach((e) => S.tl.to(e, { filter: dim, duration: 0.3 }, starts[0]));
    items.forEach((g, i) => {
      if (i) off(items[i - 1], colOf[i - 1], Math.max(starts[i] - 0.05, starts[i - 1] + 0.3)); // wait until this item has finished lighting up
      hl(g, colOf[i], starts[i]);
    });
    // At the end of the line, fade the highlight and restore the group only after the last highlight has finished appearing.
    end = Math.max(end, starts[starts.length - 1] + 0.6);
    items.forEach((g, i) => g.forEach((e) => S.tl.to(e, { filter: norm, boxShadow: zero(colOf[i]), backgroundColor: base.get(e), duration: 0.4, ease: "power2.inOut" }, end + (i === items.length - 1 ? 0 : 0.01))));
  }
  // Convert the highlighted element's rgb(a) to fill. Mix accent into opaque tiles and increase transparency on translucent labels.
  function mix(solid, c, k) {
    const m = solid.match(/[\d.]+/g).map(Number);
    if (m.length > 3 && m[3] < 1) return rgba(c, Math.min(1, m[3] + 0.16));
    return `rgb(${[0, 1, 2].map((i) => Math.round(m[i] * (1 - k) + c[i] * k)).join(",")})`;
  }
  const OK_FALLBACK = "#3ccf91";
  const robotIcon = (px) => { const c = css("--k-ok") || OK_FALLBACK; return `<svg class="pp-robot" width="${px || 40}" height="${px || 40}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3.5"/><path d="M3 9.5h18"/><path d="M7.5 13l3 2.5-3 2.5M13 18h4"/></svg>`; };

  /* Light title card in site colors matching build-poster.ts (feat/no-subs). Paper, framed panel, kicker, amber line,
     title, dark sketch on the right and "● AI PDLC Learning" below. Also the first film frame and player poster (frame 0 of the final MP4).
     Static from t=0 for o.until (1.9 s), then dissolve into the dark scene over o.fade (0.7 s). The overlay adds no time.
     o: kicker, title (html), optional lead, sketch {name,x,y,w} drawn in full without stroke animation. */
  const PAPER = { bg: "#f4f1e8", surface: "#fffdf8", ink: "#1f2d2a", muted: "#5f6863", line: "#d6d0c4", green: "#216650", amber: "#965b0d", blue: "#3f6f88" };
  const LIGHT = { "#eef0f3": PAPER.ink, "#a3a9b4": "#8a938d", "#8e96a3": "#8a938d", "#ff7a59": PAPER.amber, "#3ccf91": PAPER.green, "#7cc4ff": PAPER.blue };
  function poster(S, o) {
    if (!document.getElementById("pp-poster-css")) {
      const st = document.createElement("style"); st.id = "pp-poster-css";
      st.textContent = `.pp-poster{position:absolute;left:0;top:0;width:1920px;height:1080px;background:${PAPER.bg};z-index:40;overflow:hidden;color:${PAPER.ink}}
.pp-poster .pp-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(31,45,42,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(31,45,42,.05) 1px,transparent 1px);background-size:64px 64px}
.pp-poster .pp-frame{position:absolute;left:64px;top:64px;width:1792px;height:952px;border:2px solid ${PAPER.line};border-radius:36px;background:rgba(255,253,248,.72)}
.pp-poster .pp-kicker{position:absolute;left:128px;top:150px;width:840px;font-size:34px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${PAPER.green}}
.pp-poster .pp-rule{position:absolute;left:128px;top:214px;width:120px;height:6px;border-radius:3px;background:${PAPER.amber}}
.pp-poster .pp-title{position:absolute;left:128px;top:290px;width:860px;font-size:92px;font-weight:800;line-height:1.08;letter-spacing:-.02em;color:${PAPER.ink};text-wrap:balance}
.pp-poster .pp-lead{position:absolute;left:128px;top:640px;width:820px;font-size:40px;line-height:1.3;color:${PAPER.muted}}
.pp-poster .pp-brand{position:absolute;left:128px;top:900px;display:flex;align-items:center;gap:14px;font-size:32px;font-weight:700;color:${PAPER.muted}}
.pp-poster .pp-brand i{display:block;width:18px;height:18px;border-radius:50%;background:${PAPER.green}}
.pp-poster .pp-sk{position:absolute}.pp-poster .pp-sk svg{display:block;width:100%;height:auto;overflow:visible}`;
      document.head.appendChild(st);
    }
    const d = document.createElement("div"); d.className = "pp-poster"; d.setAttribute("data-layout-allow-overlap", ""); // card deliberately overlays the dark scene
    d.innerHTML = `<div class="pp-grid"></div><div class="pp-frame"></div><div class="pp-kicker">${o.kicker}</div><div class="pp-rule"></div><div class="pp-title">${o.title}</div>` +
      (o.lead ? `<div class="pp-lead">${o.lead}</div>` : "") + `<div class="pp-brand"><i></i>AI PDLC Learning</div>`;
    if (o.sketch) {
      const sk = document.createElement("div"); sk.className = "pp-sk";
      Object.assign(sk.style, { left: o.sketch.x + "px", top: o.sketch.y + "px", width: o.sketch.w + "px" });
      sk.innerHTML = window.SKETCHES[o.sketch.name].replace(/class="s"/g, 'class="p"').replace(/stroke="(#[0-9a-f]{6})"/gi, (m, c) => `stroke="${LIGHT[c.toLowerCase()] || c}"`);
      d.appendChild(sk);
    }
    S.root.appendChild(d);
    S.tl.to(d, { autoAlpha: 0, duration: o.fade || 0.7, ease: "power2.inOut" }, o.until != null ? o.until : 1.9);
    return d;
  }
  return { focus, robotIcon, poster, PAPER };
})();
