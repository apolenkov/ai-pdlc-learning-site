// Scene 5, Reference: the rows of the reference, then back to the PDLC strip; the last frame stays to the end.
const { R, frame, corner } = PageWin;
const W = PageWin.begin(L, { cam: frame(R.help), spot: R.help });
const HDR = corner(R.help), C = R.helpCards, go = t("Начните");
W.call("Справка", { ...HDR, at: t("Внизу") + 0.1, until: t("роли") - 0.3 });
// The number is the row on the page; the voice does not name the third one, "What to read".
const STEPS = [["роли", "Роли", 0], ["глоссарий", "Глоссарий", 1], ["ресурсы", "Ресурсы", 3]];
STEPS.forEach(([word, label, card], i) => {
  const from = t(word), until = (STEPS[i + 1] ? t(STEPS[i + 1][0]) : go) - 0.2;
  W.ring(C[card], from, until);
  W.call(label, { ...HDR, at: from + 0.05, until: until - 0.1 });
});
// "Start with the stage map and find your route": back to the strip, the first stage pulses.
W.moveCam(go, 1.3, frame(R.sdlc), "power3.inOut");
W.hopSpot(R.sdlc, go, go + 1.1);
W.call("Найдите этап", { ...corner(R.sdlc), at: go + 1.2 });
W.ring(R.nodes[0], go + 1.3, null, "round");
const pulse = W.ring(PageWin.grow(R.nodes[0], 6), go + 1.6, DUR - 0.6, "round");
tl.to(pulse, { scale: 1.15, autoAlpha: 0, duration: 0.6, ease: "power1.out", transformOrigin: "50% 50%" }, go + 1.9);
