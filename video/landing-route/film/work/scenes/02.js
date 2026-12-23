// Scene 2, PDLC map: the camera and the spotlight are on the strip, then on section 01 (joint with scene 3).
const { R, frame, corner } = PageWin;
const W = PageWin.begin(L, { cam: frame(R.sdlc), spot: R.sdlc });
const HDR = corner(R.sdlc);
const N = R.nodes.slice(0, 7), AG = R.agents.slice(0, 7), RO = R.roles.slice(0, 7), CH = R.chips.slice(0, 7), CT = R.ctas;
const bottom = (r) => r.y + r.h;
const row = (list) => { const y = Math.min(...list.map((r) => r.y)); return { x: list[0].x - 6, y: y - 2, w: list[6].x + list[6].w - list[0].x + 12, h: Math.max(...list.map(bottom)) - y + 4 }; };
W.call("Карта PDLC", { ...HDR, at: t("карта") - 0.1, until: t("Семь") - 0.3 });
// "Seven stages": a wave over the nodes, then the first and the last stage.
const w0 = t("Семь"), na = t("намерения и"), nb = t("наблюдения");
W.call("7 этапов", { ...HDR, at: w0, until: na - 0.25 });
N.forEach((r, i) => W.ring(r, w0 + 0.15 + i * 0.12, na + 0.1, "round"));
W.ring(N[0], na, nb - 0.1, "round");
W.call("Намерение", { ...HDR, at: na + 0.05, until: nb - 0.3 });
W.ring(N[6], nb, t("агент") - 0.2, "round");
W.call("Наблюдение", { ...HDR, at: nb, until: t("агент") - 0.25 });
// "The agent prepares and a person decides": the two rows of the stages in turn.
const ag = t("агент"), hu = t("человек");
W.ring(row(AG), ag, hu - 0.15);
W.call("Агент готовит", { ...HDR, at: ag + 0.05, until: hu - 0.25 });
W.ring(row(RO), hu, t("артефакт") - 0.2);
W.call("Человек решает", { ...HDR, at: hu + 0.05, until: t("артефакт") - 0.3 });
// "Its own artifact, from intent to metrics": rings from Intent to DORA.
const ar = t("артефакт"), me = t("метрик"), cu = t("Курсы");
W.call("Артефакт этапа", { ...HDR, at: ar, until: cu - 0.25 });
CH.forEach((r, i) => W.ring(r, ar + 0.1 + (i * (me - ar)) / 6, cu - 0.2));
// "Courses cover the first two stages, implementation has a workshop": CT[i] is the main link of stage i + 1.
const pr = t("реализации"), le = DUR - 2.7;
[0, 1].forEach((i) => W.ring(CT[i], cu + 0.2 + i * 0.25, pr - 0.2));
W.call("Есть курс", { ...HDR, at: cu + 0.1, until: pr - 0.25 });
W.ring(CT[3], pr, le - 0.3);
W.call("Практикум", { ...HDR, at: pr + 0.05, until: le - 0.35 });
// After the speech, without a voice: the other stages have lessons on the page.
[2, 4, 5, 6].forEach((i, k) => W.ring(CT[i], le + k * 0.1, DUR - 1.4));
W.call("Уроки", { ...HDR, at: le, until: DUR - 1.4 });
W.moveCam(DUR - 1.2, 1.1, frame(R.intent));
W.hopSpot(R.intent, DUR - 1.2, DUR - 0.5); // the 0.4 s fade ends before the scene does
