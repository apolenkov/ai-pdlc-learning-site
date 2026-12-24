// scene 1 · Home page · camera Y 0 (s 1.1) → the PDLC ribbon (seam with scene 2); spotlight: header → ribbon
const { R } = PageWin;
const W = PageWin.begin(L, { cam: { Y: 0, s: 1.1 } });
// the light title card = frame 0 (the poster), dissolves by 1.75 s; the speech starts at 2.0 s
const poster = People.poster(S, { kicker: "Главная · AI PDLC", title: "Один маршрут от&nbsp;намерения до&nbsp;работающего результата", sketch: { name: "intro-idea", x: 1010, y: 270, w: 760 }, until: 1.2, fade: 0.55 });
poster.querySelector(".pp-brand").setAttribute("data-layout-allow-caption-zone", ""); // the title card caption: until 2.1 s, there are no subtitles
W.moveSpot(R.hero, 2.0, 0.6);
const H = R.h1, NAV = R.navLinks;
const a = t("главная");
W.call("Главная страница", { to: [H.x, H.y], side: "above", align: "l", gap: 14, at: a + 0.1, until: t("Один") - 0.3 });
const m = t("Один");
W.call("Один маршрут", { to: [H.x + H.w / 2, H.y], side: "above", gap: 14, at: m, until: t("работающего") - 0.4 });   // fades 0.3 s early and leaves before «До результата»: the plates sit side by side. allow-cyrillic: on-screen plate text
const w = t("работающего");
// above the right edge of the heading: the player is on the right, the description sits under the heading — both zones are taken
W.call("До результата", { to: [H.x + H.w, H.y], side: "above", align: "r", gap: 14, at: w, until: t("Выберите") - 0.25 });
// «выберите этап или откройте справку» — the two top-menu items. allow-cyrillic: narration quote
const v = t("этап"), s = t("справку");
const out = Math.max(s + 0.9, DUR - 1.5);           // «справку» is the last word: callouts hold for ≥ 0.9 s, then the camera leaves. allow-cyrillic: narration quote
W.moveSpot(R.nav, t("Выберите") - 0.1, 0.6);
W.ring(NAV[0], v - 0.05, out + 0.6);
// «Карта PDLC»: ring only (the caption is visible on the link itself); a callout under the link would cover the heading, and on the right it would point at «Справку». allow-cyrillic: on-screen labels
W.ring(NAV[1], s - 0.05, out + 0.6);
W.call("Справка", { to: [NAV[1].x + NAV[1].w, NAV[1].y + NAV[1].h / 2], side: "right", gap: 40, at: s, until: out });
W.moveCam(out, DUR - out - 0.2, { Y: 542, s: 1.15 }, "power2.inOut");
W.hopSpot(R.sdlc, out - 0.1, DUR - 0.5);
