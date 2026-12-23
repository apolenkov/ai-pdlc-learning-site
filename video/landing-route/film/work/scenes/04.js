// Scene 4, Analysis: section 02, then the reference (joint with scene 5).
const { R, frame, corner } = PageWin;
const W = PageWin.begin(L, { cam: frame(R.analysis), spot: R.analysis });
const HDR = corner(R.analysis), k = t("анализ") + 1; // the section is named; its only card is shown without a voice
W.call("Анализ", { ...HDR, at: t("Второй") + 0.1, until: k - 0.35 });
W.ring(R.analysisCards[0], k, DUR - 1.4);
W.call("Ступени зрелости", { ...HDR, at: k, until: DUR - 1.4 });W.moveCam(DUR - 1.2, 1.1, frame(R.help));
W.hopSpot(R.help, DUR - 1.2, DUR - 0.5); // the 0.4 s fade ends before the scene does
