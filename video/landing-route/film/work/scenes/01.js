// Scene 1, Home: the camera shows the menu and the header, then the PDLC strip (joint with scene 2).
const { R, frame, corner } = PageWin;
const W = PageWin.begin(L, { cam: frame(R.nav, R.hero) });
// The light intro is frame 0 (the poster) and is gone by 1.75 s; the speech starts at 2.0 s.
const poster = People.poster(S, { kicker: "Главная · AI PDLC", title: "Один маршрут от&nbsp;намерения до&nbsp;работающего результата", sketch: { name: "intro-idea", x: 1010, y: 270, w: 760 }, until: 1.2, fade: 0.55 });
poster.querySelector(".pp-brand").setAttribute("data-layout-allow-caption-zone", ""); // on screen until 2.1 s, before the first caption
W.moveSpot(R.hero, 2.0, 0.6);
const a = t("главная"), m = t("Один"), w = t("работающего"), choose = t("Выберите");
W.call("Главная страница", { ...corner(R.hero), at: a + 0.1, until: m - 0.3 });
W.call("Один маршрут", { ...corner(R.hero), at: m, until: w - 0.4 });
W.call("Работающий результат", { ...corner(R.hero), at: w, until: choose - 0.25 });
// "Choose a stage or open the guide": in the menu the stages stand between the map and the reference.
const NAV = R.navLinks, HELP = NAV[NAV.length - 1], v = t("этап"), s = t("справку");
const out = Math.max(s + 0.9, DUR - 1.5); // the last word stays readable for 0.9 s, then the camera leaves
W.moveSpot(R.nav, choose - 0.1, 0.6);
NAV.slice(1, -1).forEach((r, i) => W.ring(r, v - 0.05 + i * 0.15, s - 0.15));
W.ring(HELP, s - 0.05, out + 0.6);
W.call("Справка", { to: [HELP.x + HELP.w, HELP.y + HELP.h / 2], side: "right", gap: 40, at: s, until: out });
W.moveCam(out, DUR - out - 0.2, frame(R.sdlc), "power2.inOut");
W.hopSpot(R.sdlc, out - 0.1, DUR - 0.5);
