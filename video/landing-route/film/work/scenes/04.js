// scene 4 · Analysis · camera Y 1155 (s 1.15) → «Справка» (seam with scene 5); spotlight on section 02. allow-cyrillic: on-screen section name
const { R } = PageWin;
const W = PageWin.begin(L, { cam: { Y: 1155, s: 1.15 }, spot: R.analysis });
const HDR = [1380, R.analysis.y + 48], [C1, C2] = R.analysisCards;
W.call("Анализ", { to: HDR, side: "center", at: t("Второй"), until: t("Карта") - 0.25 });
const k = t("Карта"), u = t("учебный");
W.ring(C1, k, u - 0.2);
W.call("Ступени зрелости", { to: HDR, side: "center", at: k + 0.05, until: u - 0.25 });   // the callout names the card as on the page, voice v1 says «Карта зрелости анализа». allow-cyrillic: on-screen and narration wording
W.ring(C2, u, DUR - 1.4);
W.call("Учебный маршрут", { to: HDR, side: "center", at: u + 0.05, until: DUR - 1.4 });
W.moveCam(DUR - 1.2, 1.1, { Y: 1595, s: 1.1 });
W.hopSpot(R.help, DUR - 1.2, DUR - 0.5);   // the 0.4 s fade-in finishes before the end of the scene
