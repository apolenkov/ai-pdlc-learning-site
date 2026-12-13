// Ролики пакета voice-landing: сколько блоков, чей голос переиспользуется, темп и паузы.
export type Film = {
  name: string;
  blocks: number;
  sharedFrom: string | null;
  reuse?: Record<string, { film: string; block: string }>;
  tempo?: number;
  tail?: number;
  finalTail?: number;
  lead?: Record<string, number>;
};

export const FILMS: Film[] = [
  { name: 'landing-overview', blocks: 7, sharedFrom: null },
  // v2 — 6 сцен, 70 с. Блок 4 — голос обзора 3 (общий текст «требования в Git … человек решает»).
  {
    name: 'landing-before-after',
    blocks: 6,
    sharedFrom: 'landing-overview',
    reuse: { 4: { film: 'landing-overview', block: '3' } },
  },
  { name: 'landing-enabling', blocks: 7, sharedFrom: null },
  // TASK-577: длинные ролики A (14 сцен) и B (13 сцен), сценарии Fable. Сцена появляется в scenes.json — блок озвучивается.
  { name: 'landing-team-long', blocks: 13, sharedFrom: null, tempo: 1.2 },
  { name: 'landing-hero', blocks: 6, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 }, // ролик-ориентир главной (586): 45–60 с
  // 586 v3 — обзорный ролик главной (4 фразы, 25–35 с), отдельный файл рядом с принятым v2; v2 не трогаем.
  { name: 'landing-hero-team', blocks: 4, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 },
  // TASK-577 «Один маршрут»: обзор под H1 главной, 8 сцен, ≈3,5 мин. Скорость голоса не меняем (tempo нет): длину держит текст. lead — 2 с тишины перед речью сцены 1 (светлая заставка).
  { name: 'landing-overview-long2', blocks: 8, sharedFrom: null, lead: { 1: 2.0 } },
  // Обзор главной v4 (20.10): 6 сцен по тексту владельца, голос Allan без tempo, lead — светлая заставка.
  { name: 'landing-overview-sections', blocks: 6, sharedFrom: null, lead: { 1: 2.0 } },
  // TASK-561 «Что делает команда развития»: ролик страницы команды, 8 сцен, ≈3,5 мин; голос без ускорения, lead — светлая заставка.
  { name: 'et-film-long', blocks: 8, sharedFrom: null, lead: { 1: 2.0 } },
  // Обзорный ролик курса «Намерение и план» (intent-overview): 5 фраз, 30–45 с, на приёмку Fable.
  { name: 'intent-overview', blocks: 5, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 },
  // Ролик публичной главной (TASK-923 · 944): заголовок → полоса PDLC → 01 → 02 → «Справка», 5 сцен; голос без ускорения, lead — светлая заставка.
  { name: 'landing-route', blocks: 5, sharedFrom: null, lead: { 1: 2.0 } },
];
