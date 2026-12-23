// Scene 3, Intent and plan: section 01, then section 02 (joint with scene 4).
const { R, frame, corner } = PageWin;
const W = PageWin.begin(L, { cam: frame(R.intent), spot: R.intent });
const HDR = corner(R.intent), k = t("Карта");
W.call("Намерение и план", { ...HDR, at: t("Первый") + 0.1, until: k - 0.3 });
W.ring(R.intentCards[0], k, DUR - 1.4);
W.call("Карта зрелости", { ...HDR, at: k + 0.05, until: DUR - 1.4 });
W.moveCam(DUR - 1.2, 1.1, frame(R.analysis));
W.hopSpot(R.analysis, DUR - 1.2, DUR - 0.5); // the 0.4 s fade ends before the scene does
